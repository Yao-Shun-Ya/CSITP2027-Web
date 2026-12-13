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

export function clearStale(
  windowMs = PRESENCE_ACTIVE_WINDOW_MS,
  database: Database.Database = getDb(),
): number {
  return database
    .prepare<[number]>('DELETE FROM presence WHERE last_seen < ?')
    .run(Date.now() - windowMs).changes;
}
