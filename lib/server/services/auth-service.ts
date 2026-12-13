import { setTimeout as sleep } from 'node:timers/promises';
import type Database from 'better-sqlite3';
import { RATE_LIMITS, SESSION_COOKIE, SESSION_MAX_AGE } from '../../shared/constants';
import { err, ok, type Result } from '../../shared/result';
import type { RequestMeta } from '../../shared/types';
import { getAdminPasswordHash, verifyPassword, type SessionCookieStore } from '../auth';
import { getDb } from '../db';
import { checkRateLimit, resetRateLimit, MAX_BUCKETS } from '../rate-limit';
import { writeAuditLog } from '../repositories/audit';
import { createSessionToken, isSessionConfigured } from '../session';

const MAX_BACKOFF_MS = 4000;
const failures = new Map<string, number>();

function backoffMs(failureCount: number): number {
  return Math.min(250 * 2 ** Math.max(failureCount - 1, 0), MAX_BACKOFF_MS);
}

export async function login(
  password: string,
  meta: RequestMeta,
  database: Database.Database = getDb(),
): Promise<Result<{ token: string; maxAge: number }>> {
  if (!isSessionConfigured()) {
    return err('INTERNAL', 'SESSION_SECRET 未配置（至少 32 字符）');
  }

  const key = `login:${meta.ipHash}`;
  const limit = checkRateLimit(key, RATE_LIMITS.login.limit, RATE_LIMITS.login.windowMs);
  if (!limit.allowed) {
    return err('RATE_LIMITED', `登录尝试过多，请 ${limit.retryAfterSeconds} 秒后再试`);
  }

  const previousFailures = failures.get(meta.ipHash) ?? 0;
  if (previousFailures > 0) {
    // 失败越多等待越久，把离线爆破的吞吐压到不可用。
    await sleep(backoffMs(previousFailures));
  }

  const hash = await getAdminPasswordHash();
  if (!hash) {
    return err('INTERNAL', '管理员口令未配置');
  }

  const valid = await verifyPassword(password, hash);
  if (!valid) {
    if (failures.size > MAX_BUCKETS) {
      failures.clear();
    }
    failures.set(meta.ipHash, previousFailures + 1);
    return err('UNAUTHORIZED', '口令不正确');
  }

  failures.delete(meta.ipHash);
  resetRateLimit(key);

  const token = await createSessionToken();
  writeAuditLog({ actor: 'admin', action: 'auth.login', target: 'session' }, database);
  return ok({ token, maxAge: SESSION_MAX_AGE });
}

export async function logout(
  cookieStore?: SessionCookieStore,
  database: Database.Database = getDb(),
): Promise<Result<void>> {
  cookieStore?.delete(SESSION_COOKIE);
  writeAuditLog({ actor: 'admin', action: 'auth.logout', target: 'session' }, database);
  return ok(undefined);
}
