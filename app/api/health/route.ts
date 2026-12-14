import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import Database from 'better-sqlite3';
import { getDb } from '@/lib/server/db';
import { resolveDatabasePath } from '@/lib/server/db-core';
import { getSite } from '@/lib/content';

export const dynamic = 'force-dynamic';

const STARTED_AT = Date.now();

interface HealthChecks {
  /** 主库能否打开、schema_migrations 能否读取。 */
  read: boolean;
  /** `PRAGMA quick_check(1)` 是否通过（能发现截断/损坏页，且不在业务库上写任何数据）。 */
  integrity: boolean;
  /** 能否立刻拿到 SQLite 写锁（`BEGIN IMMEDIATE` 后立即 ROLLBACK，不写任何行）。 */
  writeLock: boolean;
  /** 数据库所在目录能否创建、fsync、删除临时文件（磁盘满/目录只读/无权限会失败）。 */
  writeFile: boolean;
}

/**
 * 文件写探针：在数据库同目录写一个临时文件并 fsync 后立即删除。
 *
 * 只探「目录 + 磁盘」这一层：WAL 的新帧、备份文件都落在这个目录，写满/只读/无权限
 * 会在这里暴露；不触碰业务库，也不会留下文件（名字带 pid + 随机数，`wx` 防碰撞）。
 */
function probeDatabaseDirectory(databasePath: string): boolean {
  if (databasePath === ':memory:') {
    return true;
  }

  const probePath = path.join(
    path.dirname(databasePath),
    `.health-write-${process.pid}-${Date.now()}-${randomBytes(6).toString('hex')}`,
  );
  let fd: number | null = null;

  try {
    fd = fs.openSync(probePath, 'wx', 0o600);
    fs.writeSync(fd, 'ok');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.unlinkSync(probePath);
    return true;
  } catch {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // 已关闭/无法关闭都继续清理。
      }
    }
    try {
      fs.unlinkSync(probePath);
    } catch {
      // 文件可能根本没创建成功。
    }
    return false;
  }
}

/**
 * SQLite 写锁探针：用一条独立的短超时连接 `BEGIN IMMEDIATE` → `ROLLBACK`。
 *
 * - 不写任何行：只验证主库此刻能进入写事务（只读/损坏/IO 错误会失败），不产生 WAL 增长；
 * - 独立连接 + 250ms busy timeout：不污染业务连接的 busy_timeout（5s），也不会在健康检查
 *   里长时间占着写锁；
 * - `SQLITE_BUSY` / `SQLITE_LOCKED` 不算失败：说明有别的写者正在写，库显然是可写的；
 *   只有只读、磁盘满、IO/损坏类错误才判为不可写，避免正常写入期间健康检查误报 503。
 */
function probeDatabaseWriteLock(databasePath: string): boolean {
  if (databasePath === ':memory:') {
    return true;
  }

  let probe: Database.Database | null = null;
  try {
    probe = new Database(databasePath, { fileMustExist: true, timeout: 250 });
    probe.exec('BEGIN IMMEDIATE');
    probe.exec('ROLLBACK');
    return true;
  } catch (error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && (code.startsWith('SQLITE_BUSY') || code.startsWith('SQLITE_LOCKED'))) {
      return true;
    }
    return false;
  } finally {
    try {
      probe?.close();
    } catch {
      // 关闭失败不影响健康判定。
    }
  }
}

/**
 * 健康检查：Caddy、pm2 与外部拨测都探这个端点。
 *
 * 探的是「能不能写」，不只是「能不能读」（E-8）：
 * 1. `SELECT 1` + 迁移表计数：主库可读；
 * 2. `PRAGMA quick_check(1)`：库结构/页未损坏（只读检查，不写库）；
 * 3. `BEGIN IMMEDIATE` + `ROLLBACK`：主库此刻可进入写事务（不是只读/损坏）；
 * 4. 数据库目录写临时文件 + fsync + 删除：磁盘未满、目录可写（WAL/备份都依赖它）。
 *
 * 以上任一项失败 → `status: "degraded"` + HTTP 503，Caddy 与外部拨测据此告警。
 * 不在业务库上写任何行，也不会留下临时文件；正常时每 30 秒一次探活的写入量为 0。
 */
export async function GET(): Promise<Response> {
  const checks: HealthChecks = {
    read: false,
    integrity: false,
    writeLock: false,
    writeFile: false,
  };
  let migrations = 0;
  let databasePath = ':memory:';

  try {
    databasePath = resolveDatabasePath();
    const database = getDb();
    database.prepare('SELECT 1 AS ok').get();
    const row = database
      .prepare<[], { total: number }>('SELECT COUNT(*) AS total FROM schema_migrations')
      .get();
    migrations = row?.total ?? 0;
    checks.read = true;

    try {
      const result = database
        .prepare<[], { quick_check: string }>('PRAGMA quick_check(1)')
        .get();
      checks.integrity = result?.quick_check === 'ok';
    } catch {
      checks.integrity = false;
    }
  } catch {
    // 主库打不开：read/integrity/writeLock 都保持 false；仍尝试文件探针，便于区分「库坏」与「盘满」。
  }

  checks.writeLock = checks.read ? probeDatabaseWriteLock(databasePath) : false;
  checks.writeFile = probeDatabaseDirectory(databasePath);

  const dbStatus: 'ok' | 'error' = checks.read && checks.integrity ? 'ok' : 'error';
  const dbWritable = dbStatus === 'ok' && checks.writeLock && checks.writeFile;
  const healthy = dbStatus === 'ok' && dbWritable;

  if (!healthy) {
    // E-8：健康检查失败必须留下可检索的服务端线索（不记 IP/正文/路径细节）。
    console.error(
      `[health] degraded: read=${String(checks.read)} integrity=${String(checks.integrity)} writeLock=${String(checks.writeLock)} writeFile=${String(checks.writeFile)} db=${dbStatus}`,
    );
  }

  let version = 'unknown';
  try {
    version = (await getSite()).version;
  } catch {
    // 版本读不到不影响健康判定。
  }

  // E-3：APP_RELEASE 由 deploy.sh 注入（ecosystem 的 env 兜底为 release 真实路径）；
  // deploy.sh 的健康检查会比对它是否等于当前 release，认不出旧版本的问题由此解决。
  const release = process.env.APP_RELEASE?.trim() || null;

  const payload = {
    status: healthy ? 'ok' : 'degraded',
    db: dbStatus,
    dbWritable,
    checks,
    migrations,
    uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
    version,
    release,
  };

  return new Response(JSON.stringify(payload), {
    status: healthy ? 200 : 503,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
