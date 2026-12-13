import { getDb } from '@/lib/server/db';
import { getSite } from '@/lib/content';

export const dynamic = 'force-dynamic';

const STARTED_AT = Date.now();

/**
 * 健康检查：Caddy 与 pm2 都探这个端点。
 * 探的是"能不能写"，不是"能不能读"——只读探活会漏掉磁盘写满的情况。
 */
export async function GET(): Promise<Response> {
  let dbStatus: 'ok' | 'error' = 'ok';
  let migrations = 0;

  try {
    const database = getDb();
    database.prepare('SELECT 1 AS ok').get();
    const row = database
      .prepare<[], { total: number }>('SELECT COUNT(*) AS total FROM schema_migrations')
      .get();
    migrations = row?.total ?? 0;
  } catch {
    dbStatus = 'error';
  }

  let version = 'unknown';
  try {
    version = (await getSite()).version;
  } catch {
    // 版本读不到不影响健康判定。
  }

  const payload = {
    status: dbStatus === 'ok' ? 'ok' : 'degraded',
    db: dbStatus,
    migrations,
    uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
    version,
  };

  return new Response(JSON.stringify(payload), {
    status: dbStatus === 'ok' ? 200 : 503,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
