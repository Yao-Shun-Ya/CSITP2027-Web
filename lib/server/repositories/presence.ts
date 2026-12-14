import type Database from 'better-sqlite3';
import { PRESENCE_ACTIVE_WINDOW_MS } from '../../shared/constants';
import type { PresenceSession } from '../../shared/types';
import { getDb } from '../db';

interface PresenceRow {
  session_id: string;
  path: string;
  country: string | null;
  last_seen: number;
}

function toPresenceSession(row: PresenceRow): PresenceSession {
  return {
    sessionId: row.session_id,
    path: row.path,
    country: row.country,
    lastSeen: row.last_seen,
  };
}

export function touchPresence(
  sessionId: string,
  path: string,
  country?: string | null,
  now = Date.now(),
  database: Database.Database = getDb(),
): void {
  database
    .prepare<[string, string, string | null, number]>(
      `INSERT INTO presence (session_id, path, country, last_seen)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(session_id)
       DO UPDATE SET path = excluded.path, country = excluded.country, last_seen = excluded.last_seen`,
    )
    .run(sessionId, path, country ?? null, now);
}

export function countActive(
  windowMs = PRESENCE_ACTIVE_WINDOW_MS,
  database: Database.Database = getDb(),
): number {
  const row = database
    .prepare<[number], { total: number }>(
      'SELECT COUNT(*) AS total FROM presence WHERE last_seen >= ?',
    )
    .get(Date.now() - windowMs);

  return row?.total ?? 0;
}

export function listActive(
  windowMs = PRESENCE_ACTIVE_WINDOW_MS,
  limit = 50,
  database: Database.Database = getDb(),
): PresenceSession[] {
  const rows = database
    .prepare<[number, number], PresenceRow>(
      `SELECT session_id, path, country, last_seen
       FROM presence
       WHERE last_seen >= ?
       ORDER BY last_seen DESC
       LIMIT ?`,
    )
    .all(Date.now() - windowMs, Math.min(Math.max(Math.trunc(limit), 1), 200));

  return rows.map(toPresenceSession);
}

export function removePresence(
  sessionId: string,
  database: Database.Database = getDb(),
): boolean {
  return (
    database.prepare<[string]>('DELETE FROM presence WHERE session_id = ?').run(sessionId)
      .changes > 0
  );
}

/**
 * 单次清理的行数上限。
 *
 * 过期会话清理是**写事务**，而 better-sqlite3 是单写者：一次删掉几十万行会把写锁占住，
 * 期间埋点、留言、后台操作全部排队。把每次清理限制成一个小批次，最多让一次写事务
 * 变长到这个量级；剩下的过期行由下一轮清理接着删（调用方按 60 秒节流）。
 */
export const PRESENCE_STALE_BATCH = 500;

/**
 * 有界、走索引的过期会话清理：心跳路径专用。
 *
 * 为什么不是 `DELETE FROM presence WHERE last_seen < ?` 一把梭：
 * - 那条语句一次扫/删所有过期行，行数不可控（表被刷时可能一次几十万行）；
 * - 它出现在每次心跳里（原先每人 30 秒一次），于是写事务频率 = 在线人数 / 30s，
 *   而这笔清理其实每 60 秒做一次就够。
 *
 * 这里的执行计划是「用 idx_presence_seen 做索引范围扫描挑出过期 session_id，
 * 再按主键逐行删除」，代价只与过期行数有关、与表的总行数无关，且被 `LIMIT` 封顶。
 *
 * EXPLAIN QUERY PLAN 实测（2026-12-14，对本函数同一条 DELETE 语句执行）：
 *   SEARCH presence USING COVERING INDEX sqlite_autoindex_presence_1 (session_id=?)  ← 按主键删
 *   LIST SUBQUERY 1
 *   SEARCH presence USING INDEX idx_presence_seen (last_seen<?)                     ← 索引范围挑过期行
 */
export function pruneStalePresence(
  windowMs = PRESENCE_ACTIVE_WINDOW_MS,
  batch = PRESENCE_STALE_BATCH,
  now = Date.now(),
  database: Database.Database = getDb(),
): number {
  const safeBatch = Math.min(Math.max(Math.trunc(batch), 1), 10_000);

  return database
    .prepare<[number, number]>(
      `DELETE FROM presence
       WHERE session_id IN (
         SELECT session_id
         FROM presence
         WHERE last_seen < ?
         ORDER BY last_seen ASC
         LIMIT ?
       )`,
    )
    .run(now - windowMs, safeBatch).changes;
}

/**
 * 整表清理（无批次上限）。
 *
 * 只供测试（tests/presence-repo.test.ts）与将来可能的离线维护脚本使用；
 * **在线心跳路径必须走 `pruneStalePresence`**——这条语句不设上限，
 * 放在请求路径上会把写锁按表大小占住。
 */
export function clearStale(
  windowMs = PRESENCE_ACTIVE_WINDOW_MS,
  database: Database.Database = getDb(),
): number {
  return database
    .prepare<[number]>('DELETE FROM presence WHERE last_seen < ?')
    .run(Date.now() - windowMs).changes;
}
