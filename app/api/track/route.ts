import { getRequestMeta } from '@/lib/server/request';
import { track } from '@/lib/server/services/analytics-service';

/**
 * 埋点端点：只接受同源 POST。
 *
 * 任何失败都返回 204 而不是错误码——埋点挂了不该让访客看到 500，
 * 也不该让爬虫据此探测出哪些路径在统计范围内。
 */
export async function POST(request: Request): Promise<Response> {
  const noContent = (): Response =>
    new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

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

    const body: unknown = await request.json();
    track(body, getRequestMeta(request.headers));

    return noContent();
  } catch {
    return noContent();
  }
}
