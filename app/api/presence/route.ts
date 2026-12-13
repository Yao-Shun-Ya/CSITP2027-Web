import { PRESENCE_ACTIVE_WINDOW_MS, SSE_MAX_CONNECTIONS } from '@/lib/shared/constants';
import { getRequestMeta } from '@/lib/server/request';
import { clearStale, countActive, listActive, touchPresence } from '@/lib/server/repositories/presence';

export const dynamic = 'force-dynamic';

const PUSH_INTERVAL_MS = 3000;
const RECENT_LIMIT = 8;
const MAX_SESSION_ID_LENGTH = 64;
const MAX_PATH_LENGTH = 200;

/** 活跃连接计数：SSE 是长连接，超限必须硬拒，否则慢客户端能把进程拖死。 */
let activeConnections = 0;

interface Snapshot {
  online: number;
  pages: { path: string; count: number }[];
  recent: { path: string; country: string | null; agoSeconds: number }[];
}

function buildSnapshot(): Snapshot {
  const sessions = listActive(PRESENCE_ACTIVE_WINDOW_MS, SSE_MAX_CONNECTIONS);
  const now = Date.now();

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

export async function GET(request: Request): Promise<Response> {
  if (activeConnections >= SSE_MAX_CONNECTIONS) {
    return new Response('too many connections', { status: 503 });
  }

  activeConnections += 1;
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | null = null;
  let released = false;

  const release = (): void => {
    if (released) {
      return;
    }
    released = true;
    activeConnections = Math.max(0, activeConnections - 1);
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const push = (): void => {
        try {
          const payload = `data: ${JSON.stringify(buildSnapshot())}\n\n`;
          controller.enqueue(encoder.encode(payload));
        } catch {
          // 控制器已关闭：等 abort 事件统一清理。
        }
      };

      push();
      timer = setInterval(push, PUSH_INTERVAL_MS);

      request.signal.addEventListener('abort', () => {
        release();
        try {
          controller.close();
        } catch {
          // 已经关闭过。
        }
      });
    },
    cancel() {
      release();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      // 反代（nginx/Caddy）默认会缓冲 SSE，必须显式关掉。
      'X-Accel-Buffering': 'no',
    },
  });
}

/** 心跳：客户端每 30 秒报一次自己在哪个页面。 */
export async function POST(request: Request): Promise<Response> {
  try {
    const body: unknown = await request.json();
    if (typeof body !== 'object' || body === null) {
      return new Response(null, { status: 400 });
    }

    const record = body as { sessionId?: unknown; path?: unknown };
    const sessionId = typeof record.sessionId === 'string' ? record.sessionId.slice(0, MAX_SESSION_ID_LENGTH) : '';
    const path = typeof record.path === 'string' ? record.path.slice(0, MAX_PATH_LENGTH) : '';

    if (sessionId.length === 0 || path.length === 0) {
      return new Response(null, { status: 400 });
    }

    const meta = getRequestMeta(request.headers);
    touchPresence(sessionId, path, meta.country);

    // 顺手清一次过期会话，避免无人访问时表无限增长。
    clearStale(PRESENCE_ACTIVE_WINDOW_MS);

    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
