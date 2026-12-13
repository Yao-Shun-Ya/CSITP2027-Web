import type Database from 'better-sqlite3';
import type {
  GuestbookEntry,
  GuestbookListItem,
  GuestbookStatus,
  ReactionEmoji,
  ReactionSummary,
  ReactionTargetType,
} from '../../shared/types';
import { getDb } from '../db';

interface GuestbookRow {
  id: number;
  display_name: string;
  affiliation: string | null;
  message: string;
  ip_hash: string;
  status: GuestbookStatus;
  is_read: number;
  created_at: number;
  approved_at: number | null;
  reaction_count: number;
}

export interface CreateGuestbookEntryInput {
  displayName: string;
  affiliation?: string | null;
  message: string;
  ipHash: string;
}

export interface ListGuestbookOptions {
  status?: GuestbookStatus;
  limit?: number;
  offset?: number;
  sort?: 'new' | 'top';
}

export interface ListGuestbookResult {
  items: GuestbookListItem[];
  total: number;
}

export interface ToggleReactionInput {
  targetType: ReactionTargetType;
  targetId: number;
  emoji: ReactionEmoji;
  ipHash: string;
}

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

function clampLimit(limit: number | undefined): number {
  if (limit === undefined) {
    return DEFAULT_LIMIT;
  }
  return Math.min(Math.max(Math.trunc(limit), 1), MAX_LIMIT);
}

function clampOffset(offset: number | undefined): number {
  if (offset === undefined) {
    return 0;
  }
  return Math.max(Math.trunc(offset), 0);
}

function toGuestbookListItem(row: GuestbookRow): GuestbookListItem {
  return {
    id: row.id,
    displayName: row.display_name,
    affiliation: row.affiliation,
    message: row.message,
    ipHash: row.ip_hash,
    status: row.status,
    isRead: row.is_read === 1,
    createdAt: row.created_at,
    approvedAt: row.approved_at,
    reactionCount: row.reaction_count,
  };
}

function emptyReactionSummary(): ReactionSummary {
  return { like: 0, insight: 0, repro: 0, question: 0 };
}

export function createGuestbookEntry(
  input: CreateGuestbookEntryInput,
  database: Database.Database = getDb(),
): GuestbookEntry {
  const createdAt = Date.now();
  const info = database
    .prepare<[string, string | null, string, string, number]>(
      `INSERT INTO guestbook (display_name, affiliation, message, ip_hash, status, is_read, created_at)
       VALUES (?, ?, ?, ?, 'pending', 0, ?)`,
    )
    .run(input.displayName, input.affiliation ?? null, input.message, input.ipHash, createdAt);

  return {
    id: Number(info.lastInsertRowid),
    displayName: input.displayName,
    affiliation: input.affiliation ?? null,
    message: input.message,
    ipHash: input.ipHash,
    status: 'pending',
    isRead: false,
    createdAt,
    approvedAt: null,
  };
}

export function listGuestbook(
  options: ListGuestbookOptions = {},
  database: Database.Database = getDb(),
): ListGuestbookResult {
  const status = options.status ?? null;
  const limit = clampLimit(options.limit);
  const offset = clampOffset(options.offset);

  const rows =
    options.sort === 'top'
      ? database
          .prepare<[GuestbookStatus | null, GuestbookStatus | null, number, number], GuestbookRow>(
            `SELECT g.id, g.display_name, g.affiliation, g.message, g.ip_hash, g.status, g.is_read,
                    g.created_at, g.approved_at, COUNT(r.id) AS reaction_count
             FROM guestbook g
             LEFT JOIN reactions r ON r.target_type = 'guestbook' AND r.target_id = g.id
             WHERE (? IS NULL OR g.status = ?)
             GROUP BY g.id
             ORDER BY reaction_count DESC, g.created_at DESC, g.id DESC
             LIMIT ? OFFSET ?`,
          )
          .all(status, status, limit, offset)
      : database
          .prepare<[GuestbookStatus | null, GuestbookStatus | null, number, number], GuestbookRow>(
            `SELECT g.id, g.display_name, g.affiliation, g.message, g.ip_hash, g.status, g.is_read,
                    g.created_at, g.approved_at, COUNT(r.id) AS reaction_count
             FROM guestbook g
             LEFT JOIN reactions r ON r.target_type = 'guestbook' AND r.target_id = g.id
             WHERE (? IS NULL OR g.status = ?)
             GROUP BY g.id
             ORDER BY g.created_at DESC, g.id DESC
             LIMIT ? OFFSET ?`,
          )
          .all(status, status, limit, offset);

  const totalRow = database
    .prepare<[GuestbookStatus | null, GuestbookStatus | null], { total: number }>(
      'SELECT COUNT(*) AS total FROM guestbook WHERE (? IS NULL OR status = ?)',
    )
    .get(status, status);

  return { items: rows.map(toGuestbookListItem), total: totalRow?.total ?? 0 };
}

export function moderateGuestbook(
  id: number,
  status: GuestbookStatus,
  database: Database.Database = getDb(),
): boolean {
  const now = Date.now();
  const info = database
    .prepare<[GuestbookStatus, GuestbookStatus, number, number]>(
      `UPDATE guestbook
       SET status = ?,
           approved_at = CASE WHEN ? = 'approved' THEN ? ELSE approved_at END
       WHERE id = ?`,
    )
    .run(status, status, now, id);

  return info.changes > 0;
}

export function markGuestbookRead(
  id: number,
  isRead: boolean,
  database: Database.Database = getDb(),
): boolean {
  const info = database
    .prepare<[number, number]>('UPDATE guestbook SET is_read = ? WHERE id = ?')
    .run(isRead ? 1 : 0, id);

  return info.changes > 0;
}

export function deleteGuestbook(
  id: number,
  database: Database.Database = getDb(),
): boolean {
  // reactions 没有外键，留言删除时一并清掉，避免留下指向空目标的计数。
  const run = database.transaction((): boolean => {
    database
      .prepare<[ReactionTargetType, number]>(
        'DELETE FROM reactions WHERE target_type = ? AND target_id = ?',
      )
      .run('guestbook', id);

    return database.prepare<[number]>('DELETE FROM guestbook WHERE id = ?').run(id).changes > 0;
  });

  return run();
}

export function getReactionSummary(
  targetType: ReactionTargetType,
  targetIds: number[],
  database: Database.Database = getDb(),
): Record<number, ReactionSummary> {
  const summary: Record<number, ReactionSummary> = {};
  for (const id of targetIds) {
    summary[id] = emptyReactionSummary();
  }

  if (targetIds.length === 0) {
    return summary;
  }

  // 用 json_each 展开 id 列表，既避免拼接 SQL，也避免 IN 参数数量上限。
  const rows = database
    .prepare<
      [ReactionTargetType, string],
      { target_id: number; emoji: ReactionEmoji; total: number }
    >(
      `SELECT target_id, emoji, COUNT(*) AS total
       FROM reactions
       WHERE target_type = ? AND target_id IN (SELECT value FROM json_each(?))
       GROUP BY target_id, emoji`,
    )
    .all(targetType, JSON.stringify(targetIds));

  for (const row of rows) {
    const counts = summary[row.target_id];
    if (counts) {
      counts[row.emoji] = row.total;
    }
  }

  return summary;
}

export function toggleReaction(
  input: ToggleReactionInput,
  database: Database.Database = getDb(),
): { added: boolean } {
  const run = database.transaction((): { added: boolean } => {
    const existing = database
      .prepare<[ReactionTargetType, number, ReactionEmoji, string], { id: number }>(
        `SELECT id FROM reactions
         WHERE target_type = ? AND target_id = ? AND emoji = ? AND ip_hash = ?`,
      )
      .get(input.targetType, input.targetId, input.emoji, input.ipHash);

    if (existing) {
      database.prepare<[number]>('DELETE FROM reactions WHERE id = ?').run(existing.id);
      return { added: false };
    }

    const info = database
      .prepare<[ReactionTargetType, number, ReactionEmoji, string, number]>(
        `INSERT OR IGNORE INTO reactions (target_type, target_id, emoji, ip_hash, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(input.targetType, input.targetId, input.emoji, input.ipHash, Date.now());

    return { added: info.changes > 0 };
  });

  return run();
}
