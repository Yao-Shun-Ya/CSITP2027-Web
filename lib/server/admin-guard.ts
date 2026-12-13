import { cookies, headers } from 'next/headers';
import { requireAdmin } from '@/lib/server/auth';
import { err, type Result } from '@/lib/shared/result';

/**
 * 管理动作的统一闸门：先验签会话，再核对同源。
 *
 * Server Actions 自带 Origin 校验，但显式再核一次不花钱，
 * 而且能在代理改写 Origin 的部署里给出一致的拒绝语义。
 */
export async function requireAdminRequest(): Promise<Result<void>> {
  const session = await requireAdmin(await cookies());
  if (!session.ok) {
    return session;
  }

  const requestHeaders = await headers();
  const origin = requestHeaders.get('origin');
  const host = requestHeaders.get('host');

  if (origin !== null && host !== null) {
    let originHost: string;
    try {
      originHost = new URL(origin).host;
    } catch {
      return err('FORBIDDEN', '跨站请求被拒绝');
    }
    if (originHost !== host) {
      return err('FORBIDDEN', '跨站请求被拒绝');
    }
  }

  return { ok: true, data: undefined };
}
