import type Database from 'better-sqlite3';
import type { AuditLogEntry } from '../../shared/types';
import { getDb } from '../db';

interface AuditRow {
  id: number;
  actor: string;
  action: string;
  target: string | null;
  detail: string | null;
  created_at: number;
}

export interface WriteAuditLogInput {
  actor: string;
  action: string;
  target?: string | null;
  detail?: string | null;
}

function toAuditLogEntry(row: AuditRow): AuditLogEntry {
  return {
    id: row.id,
    actor: row.actor,
    action: row.action,
    target: row.target,
    detail: row.detail,
    createdAt: row.created_at,
  };
}

export function writeAuditLog(
  input: WriteAuditLogInput,
  database: Database.Database = getDb(),
): AuditLogEntry {
  const createdAt = Date.now();
  const info = database
    .prepare<[string, string, string | null, string | null, number]>(
      'INSERT INTO audit_log (actor, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?)',
    )
    .run(input.actor, input.action, input.target ?? null, input.detail ?? null, createdAt);

  return {
    id: Number(info.lastInsertRowid),
    actor: input.actor,
    action: input.action,
    target: input.target ?? null,
    detail: input.detail ?? null,
    createdAt,
  };
}

export function listAuditLog(
  limit = 50,
  database: Database.Database = getDb(),
): AuditLogEntry[] {
  const rows = database
    .prepare<[number], AuditRow>(
      `SELECT id, actor, action, target, detail, created_at
       FROM audit_log
       ORDER BY created_at DESC, id DESC
       LIMIT ?`,
    )
    .all(limit);

  return rows.map(toAuditLogEntry);
}
