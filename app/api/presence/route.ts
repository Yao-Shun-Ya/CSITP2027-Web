import { PRESENCE_ACTIVE_WINDOW_MS, SSE_MAX_CONNECTIONS } from '@/lib/shared/constants';
import { consumeToken } from '@/lib/server/rate-limit';
import { getClientIp, getRequestMeta, hashIp, readJsonBody } from '@/lib/server/request';
import {
  countActive,
  listActive,
  pruneStalePresence,
  touchPresence,
} from '@/lib/server/repositories/presence';

export const dynamic = 'force-dynamic';

const PUSH_INTERVAL_MS = 3000;
const RECENT_LIMIT = 8;
const MAX_SESSION_ID_LENGTH = 64;
const MAX_PATH_LENGTH = 200;
/**
 * 心跳合法 payload 只有 sessionId + path（合计几百字节）；8 KB 留足余量，
 * 超限直接 413，不再把任意大小的 body 读进内存（E-9）。
 */
const MAX_BODY_BYTES = 8 * 1024;
/** 与 SSE_MAX_CONNECTIONS 解耦：连接上限是「允许多少条 SSE」，列表上限只决定一帧里最多列多少行。 */
const PRESENCE_LIST_LIMIT = 50;

/**
 * 心跳限流（令牌桶，按 IP）：容量 10 + 平均每 6 秒回填 1 个。
 * 正常心跳是每人 30 秒一次（含页面刚打开时的一次），远低于这个速率；
 * 容量 10 留给同一出口 IP 下多标签页/多设备的正常突发，同时把持续刷量压到每分钟 10 次。
 */
const HEARTBEAT_BUCKET_CAPACITY = 10;
const HEARTBEAT_TOKENS_PER_SECOND = HEARTBEAT_BUCKET_CAPACITY / 60;

/**
 * 过期会话清理节流：60 秒最多清一次。
 *
 * 原先每次心跳都执行一次全量 DELETE，写事务频率 = 在线人数 / 30 秒，
 * 而 better-sqlite3 单写者，这些写事务会和埋点、留言、后台操作抢同一把写锁。
 * 清理本身不需要这么勤：活跃窗口是 90 秒，60 秒清一次已经足够让表保持有界。
 */
const STALE_PRUNE_INTERVAL_MS = 60_000;

/** 客户端（PresenceStream）用 crypto.randomUUID() 生成会话 ID；这里只收紧形状，不建立身份。 */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Snapshot {
  online: number;
  pages: { path: string; count: number }[];
  recent: { path: string; country: string | null; agoSeconds: number }[];
}

type Subscriber = ReadableStreamDefaultController<Uint8Array>;

const encoder = new TextEncoder();

/**
 * 所有 SSE 连接共享的订阅表。
 * 模块级单例：同一进程内所有连接读写同一份状态（pm2 instances: 1）。
 */
const subscribers = new Set<Subscriber>();

/** 共享广播定时器：只在有订阅者时存在，最后一个订阅者离开时立刻清掉。 */
let ticker: ReturnType<typeof setInterval> | null = null;

/** 最近一次广播出去的帧：新连接先收这一帧，首帧不必等下一次 tick。 */
// 因背压丢弃的帧数（仅用于诊断；不记日志，避免慢消费者刷屏）。
let droppedFrames = 0;

let latestFrame: { payload: Uint8Array; computedAt: number } | null = null;

let lastPruneAt = 0;

/**
 * 只算一次快照：整帧用同一个 `now`，保证 online / pages / agoSeconds 出自同一时刻。
 */
function buildSnapshot(now: number): Snapshot {
  const sessions = listActive(PRESENCE_ACTIVE_WINDOW_MS, PRESENCE_LIST_LIMIT);

  const pageCounts = new Map<string, number>();
  for (const session of sessions) {
    pageCounts.set(session.path, (pageCounts.get(session.path) ?? 0) + 1);
  }

  return {
    online: countActive(PRESENCE_ACTIVE_WINDOW_MS),
    pages: Array.from(pageCounts, ([path, count]) => ({ path, count })).sort((a, b) => b.count - a.count),
    recent: sessions.slice(0, RECENT_LIMIT).map((session) => ({
      path: session.path,
      country: session.country,
      agoSeconds: Math.max(0, Math.floor((now - session.lastSeen) / 1000)),
    })),
  };
}

/** 节流后的过期清理；失败不影响心跳写入与广播。 */
function maybePruneStale(now: number): void {
  if (now - lastPruneAt < STALE_PRUNE_INTERVAL_MS) {
    return;
  }
  lastPruneAt = now;

  try {
    pruneStalePresence(PRESENCE_ACTIVE_WINDOW_MS, undefined, now);
  } catch {
    // 清理是尽力而为：下一轮再试。
  }
}

/**
 * 一次 tick：算一帧，广播给所有连接，然后（最多 60 秒一次）清过期会话。
 *
 * 这是这次修 E-5 的核心：N 条连接 = 每 3 秒 2 条 SQL（listActive + countActive），
 * 而不是 N × 2 条。所有连接拿到的是同一个 Uint8Array 负载，
 * 因此也不可能出现「A 连接看到旧帧、B 连接看到新帧」——旧的每连接定时器相位不同，
 * 反而存在这种不一致。
 *
 * 为什么单快照不会让不同连接看到过期数据：
 * 1. 帧的最大年龄 = 一个 tick（3 秒）。旧实现里每条连接自己的快照同样要等它自己的
 *    定时器触发（也是每 3 秒），从查库到 enqueue 的滞后一样存在；共享后只是把
 *    「各自算一次」变成「同一时刻算一次」，所有连接的帧龄相同。
 * 2. 客户端的停更阈值是 12 秒（PresenceStream 的 STALE_AFTER_MS），3 秒的帧龄不足以
 *    触发「数据停更」，所以没有哪条连接会比别的更早被判成 stale。
 * 3. 帧里的 `agoSeconds` 在服务端按广播时刻算好；同一帧里的相对时间对所有人都一致，
 *    不会出现同一时刻两个连接对同一会话显示不同 ago 的情况。
 */
function broadcast(): void {
  const now = Date.now();

  let payload: Uint8Array;
  try {
    payload = encoder.encode(`data: ${JSON.stringify(buildSnapshot(now))}\n\n`);
  } catch {
    // 数据库暂时不可用：保留上一帧，等下一次 tick 再试；不因此掐断连接。
    return;
  }

  latestFrame = { payload, computedAt: now };

  for (const controller of subscribers) {
    try {
      // 背压：`desiredSize` 为负数说明这个连接的队列已经堆起来了（消费端慢）。
      // presence 是「只要最新状态」的流，堆帧没有意义——丢帧比排队更正确：
      // 慢消费者继续丢帧直到追上，快消费者完全不受影响。
      // 注意 `desiredSize` 在部分实现里可能是 null（流已关闭），那就交给下面的 catch。
      if (controller.desiredSize !== null && controller.desiredSize < 0) {
        droppedFrames += 1;
        continue;
      }
      controller.enqueue(payload);
    } catch {
      // 控制器已关闭但 abort/cancel 还没回调：这里顺手摘掉，避免永久占用订阅表。
      subscribers.delete(controller);
    }
  }

  // 所有订阅者都被判定为已关闭时，别留下一个空转的定时器。
  if (subscribers.size === 0) {
    stopTicker();
  }

  maybePruneStale(now);
}

/** 第一个订阅者到达时启动定时器，并立刻广播一帧（首帧不用等 3 秒）。 */
function ensureTicker(): void {
  if (ticker !== null) {
    return;
  }

  broadcast();
  if (subscribers.size === 0) {
    return;
  }

  ticker = setInterval(broadcast, PUSH_INTERVAL_MS);
}

/** 没有订阅者时停掉定时器：不留下无限增长的定时器。 */
function stopTicker(): void {
  if (ticker === null) {
    return;
  }
  if (subscribers.size > 0) {
    return;
  }

  clearInterval(ticker);
  ticker = null;
}

/**
 * 释放一条连接。
 * abort（客户端断开）与 cancel（流被取消）两条路径都会走到这里；
 * 因为两个操作（从订阅表 delete、无订阅者时停表）都是幂等的，重复调用无害。
 */
function releaseSubscriber(controller: Subscriber): void {
  subscribers.delete(controller);
  stopTicker();
}

export async function GET(request: Request): Promise<Response> {
  if (subscribers.size >= SSE_MAX_CONNECTIONS) {
    return new Response('too many connections', { status: 503 });
  }

  let subscriber: Subscriber | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      subscriber = controller;

      // 已有共享帧在播：先补发这一帧，首帧不必等下一次 tick。
      // 帧龄 ≤ 一个 tick，对客户端而言和「刚算出来」没有可观测差别（停更阈值 12 秒）。
      if (
        ticker !== null &&
        latestFrame !== null &&
        Date.now() - latestFrame.computedAt <= PUSH_INTERVAL_MS
      ) {
        try {
          controller.enqueue(latestFrame.payload);
        } catch {
          // 首帧没发出去也不影响后续 tick。
        }
      }

      subscribers.add(controller);
      ensureTicker();

      request.signal.addEventListener('abort', () => {
        releaseSubscriber(controller);
        try {
          controller.close();
        } catch {
          // 已经关闭过。
        }
      });
    },
    cancel() {
      // 消费者主动取消流（Next 在客户端断开时既可能 abort 也可能 cancel）。
      if (subscriber !== null) {
        releaseSubscriber(subscriber);
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      // 反代（nginx/Caddy）默认会缓冲 SSE，必须显式关掉。
      'X-Accel-Buffering': 'no',
      // 背压丢帧计数：只用于诊断（放响应头，不写日志，避免慢消费者刷屏）。
      'X-Presence-Dropped-Frames': String(droppedFrames),
    },
  });
}

/** 心跳：客户端每 30 秒报一次自己在哪个页面。 */
export async function POST(request: Request): Promise<Response> {
  // 同源校验：浏览器跨站提交会带 Origin，与 Host 不一致就拒绝；
  // 非浏览器客户端（没有 Origin）不拦——与 /api/track 的口径一致。
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (origin !== null && host !== null) {
    let originHost: string | null = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = null;
    }
    if (originHost === null || originHost !== host) {
      return new Response(null, { status: 403, headers: { 'Cache-Control': 'no-store' } });
    }
  }

  // 按 IP 的令牌桶：超限返回 429 + Retry-After，让客户端知道多久后可以再发。
  const limit = consumeToken(
    `presence:${hashIp(getClientIp(request.headers))}`,
    HEARTBEAT_BUCKET_CAPACITY,
    HEARTBEAT_TOKENS_PER_SECOND,
  );
  if (!limit.allowed) {
    return new Response(null, {
      status: 429,
      headers: {
        'Retry-After': String(limit.retryAfterSeconds),
        'Cache-Control': 'no-store',
      },
    });
  }

  try {
    // 限流之后再读 body；先按 Content-Length 预检、再流式限读，超限返回 413（E-9）。
    const parsedBody = await readJsonBody(request, MAX_BODY_BYTES);
    if (!parsedBody.ok) {
      return parsedBody.reason === 'too_large'
        ? new Response(null, { status: 413, headers: { 'Cache-Control': 'no-store' } })
        : new Response(null, { status: 400 });
    }

    const body: unknown = parsedBody.body;
    if (typeof body !== 'object' || body === null) {
      return new Response(null, { status: 400 });
    }

    const record = body as { sessionId?: unknown; path?: unknown };
    const sessionId = typeof record.sessionId === 'string' ? record.sessionId.slice(0, MAX_SESSION_ID_LENGTH) : '';
    const path = typeof record.path === 'string' ? record.path.slice(0, MAX_PATH_LENGTH) : '';

    if (!UUID_PATTERN.test(sessionId) || path.length === 0) {
      return new Response(null, { status: 400 });
    }

    const meta = getRequestMeta(request.headers);
    touchPresence(sessionId, path, meta.country);

    // 过期会话清理：有界、走索引、每 60 秒最多一次（不再每次心跳全表 DELETE）。
    maybePruneStale(Date.now());

    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
