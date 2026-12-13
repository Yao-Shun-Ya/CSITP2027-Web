'use server';

import { headers } from 'next/headers';
import { getRequestMeta } from '@/lib/server/request';
import { track } from '@/lib/server/services/analytics-service';
import { err, ok, type Result } from '@/lib/shared/result';

/**
 * 下载计数走 Server Action 而不是 sendBeacon：
 * 下载多半发生在 `download` 属性的链接上，页面可能正在卸载，
 * 信标容易丢；服务端调用则不依赖页面存活。
 */
export async function trackDownload(target: string): Promise<Result<{ ok: true }>> {
  try {
    const meta = getRequestMeta(await headers());
    const result = track({ type: 'download', path: '/artifacts', target }, meta);

    return result.ok ? ok({ ok: true }) : err(result.error.code, result.error.message);
  } catch {
    return err('INTERNAL', '计数失败');
  }
}
