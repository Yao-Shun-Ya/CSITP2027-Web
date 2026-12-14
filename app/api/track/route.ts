import { RATE_LIMITS } from '@/lib/shared/constants';
import { checkRateLimit } from '@/lib/server/rate-limit';
import { getRequestMeta, readJsonBody } from '@/lib/server/request';
import { track } from '@/lib/server/services/analytics-service';

/**
 * 埋点合法 payload 只有 type/path/target 三个字段（合计几百字节），
 * 8 KB 留足余量；超过即 413，不再把整个 body 读进内存（E-9）。
 */
const MAX_BODY_BYTES = 8 * 1024;

/**
 * 埋点端点：只接受同源 POST。
 *
 * 任何失败都返回 204 而不是错误码——埋点挂了不该让访客看到 500，
 * 也不该让爬虫据此探测出哪些路径在统计范围内。
 * 唯一例外是请求体超限：返回 413，避免调用方把「被丢弃」误当成「已记账」。
 */
export async function POST(request: Request): Promise<Response> {
  const noContent = (): Response =>
    new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  const payloadTooLarge = (): Response =>
    new Response(null, { status: 413, headers: { 'Cache-Control': 'no-store' } });

  try {
    const origin = request.headers.get('origin');
    const host = request.headers.get('host');
    if (origin !== null && host !== null) {
      let originHost: string;
      try {
        originHost = new URL(origin).host;
      } catch {
        return noContent();
      }
      if (originHost !== host) {
        return noContent();
      }
    }

    const meta = getRequestMeta(request.headers);

    // 先限流、再读 body（E-9）：已超限的 IP 连请求体都不解析。
    //
    // 这里用 `track:pre:<ipHash>`，与 analytics-service 内部的 `track:<ipHash>`
    // 是**两个独立的桶但同样的阈值/窗口**，避免同一请求被扣两次令牌：
    // 预检通过的请求才会进入解析，之后 track() 再消耗服务层桶；两桶从同一请求起算、
    // 按同一顺序消耗，生效阈值仍是 60 次/分钟。区别只是超限请求在读取 body 前被挡下。
    // 注：schema 校验不通过的请求也会消耗预检桶（解析前无法区分），所以有效请求的
    // 实际上限只会更保守，不会更宽。
    const preLimit = checkRateLimit(
      `track:pre:${meta.ipHash}`,
      RATE_LIMITS.track.limit,
      RATE_LIMITS.track.windowMs,
    );
    if (!preLimit.allowed) {
      return noContent();
    }

    const parsed = await readJsonBody(request, MAX_BODY_BYTES);
    if (!parsed.ok) {
      return parsed.reason === 'too_large' ? payloadTooLarge() : noContent();
    }

    track(parsed.body, meta);

    return noContent();
  } catch {
    return noContent();
  }
}
