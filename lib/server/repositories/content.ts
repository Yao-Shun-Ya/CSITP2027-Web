import type Database from 'better-sqlite3';
import type {
  Content,
  ContentKind,
  ContentLang,
  ContentRevision,
  ContentStatus,
  MediaAsset,
} from '../../shared/types';
import { getDb } from '../db';
import { writeAuditLog } from './audit';

interface ContentRow {
  id: number;
  kind: ContentKind;
  slug: string;
  lang: ContentLang;
  title: string;
  summary: string | null;
  body_md: string | null;
  payload: string;
  status: ContentStatus;
  version: number;
  published_at: number | null;
  created_at: number;
  updated_at: number;
}

interface RevisionRow {
  id: number;
  content_id: number;
  version: number;
  snapshot: string;
  author: string | null;
  note: string | null;
  created_at: number;
}

interface MediaRow {
  id: number;
  content_id: number | null;
  path: string;
  mime: string;
  bytes: number;
  sha256: string | null;
  caption: string | null;
  created_at: number;
}

export interface ListContentsOptions {
  kind?: ContentKind;
  status?: ContentStatus;
  lang?: ContentLang;
  limit?: number;
  offset?: number;
}

export interface ListContentsResult {
  items: Content[];
  total: number;
}

export interface UpsertContentInput {
  kind: ContentKind;
  slug: string;
  lang?: ContentLang;
  title: string;
  summary?: string | null;
  bodyMd?: string | null;
  payload?: string;
  author?: string | null;
  note?: string | null;
}

export interface AddMediaInput {
  contentId?: number | null;
  path: string;
  mime: string;
  bytes: number;
  sha256?: string | null;
  caption?: string | null;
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

function toContent(row: ContentRow): Content {
  return {
    id: row.id,
    kind: row.kind,
    slug: row.slug,
    lang: row.lang,
    title: row.title,
    summary: row.summary,
    bodyMd: row.body_md,
    payload: row.payload,
    status: row.status,
    version: row.version,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRevision(row: RevisionRow): ContentRevision {
  return {
    id: row.id,
    contentId: row.content_id,
    version: row.version,
    snapshot: row.snapshot,
    author: row.author,
    note: row.note,
    createdAt: row.created_at,
  };
}

function toMediaAsset(row: MediaRow): MediaAsset {
  return {
    id: row.id,
    contentId: row.content_id,
    path: row.path,
    mime: row.mime,
    bytes: row.bytes,
    sha256: row.sha256,
    caption: row.caption,
    createdAt: row.created_at,
  };
}

function insertRevision(
  database: Database.Database,
  contentId: number,
  version: number,
  snapshot: string,
  author: string | null,
  note: string | null,
  createdAt: number,
): void {
  database
    .prepare<[number, number, string, string | null, string | null, number]>(
      `INSERT INTO content_revisions (content_id, version, snapshot, author, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(contentId, version, snapshot, author, note, createdAt);
}

export function listContents(
  options: ListContentsOptions = {},
  database: Database.Database = getDb(),
): ListContentsResult {
  const kind = options.kind ?? null;
  const status = options.status ?? null;
  const lang = options.lang ?? null;
  const limit = clampLimit(options.limit);
  const offset = clampOffset(options.offset);

  const rows = database
    .prepare<
      [
        ContentKind | null,
        ContentKind | null,
        ContentStatus | null,
        ContentStatus | null,
        ContentLang | null,
        ContentLang | null,
        number,
        number,
      ],
      ContentRow
    >(
      `SELECT id, kind, slug, lang, title, summary, body_md, payload, status, version, published_at, created_at, updated_at
       FROM contents
       WHERE (? IS NULL OR kind = ?)
         AND (? IS NULL OR status = ?)
         AND (? IS NULL OR lang = ?)
       ORDER BY COALESCE(published_at, updated_at) DESC, id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(kind, kind, status, status, lang, lang, limit, offset);

  const totalRow = database
    .prepare<
      [
        ContentKind | null,
        ContentKind | null,
        ContentStatus | null,
        ContentStatus | null,
        ContentLang | null,
        ContentLang | null,
      ],
      { total: number }
    >(
      `SELECT COUNT(*) AS total
       FROM contents
       WHERE (? IS NULL OR kind = ?)
         AND (? IS NULL OR status = ?)
         AND (? IS NULL OR lang = ?)`,
    )
    .get(kind, kind, status, status, lang, lang);

  return { items: rows.map(toContent), total: totalRow?.total ?? 0 };
}

export function getContentBySlug(
  kind: ContentKind,
  slug: string,
  lang: ContentLang = 'zh',
  database: Database.Database = getDb(),
): Content | null {
  const row = database
    .prepare<[ContentKind, string, ContentLang], ContentRow>(
      `SELECT id, kind, slug, lang, title, summary, body_md, payload, status, version, published_at, created_at, updated_at
       FROM contents
       WHERE kind = ? AND slug = ? AND lang = ?`,
    )
    .get(kind, slug, lang);

  return row ? toContent(row) : null;
}

export function getContentById(
  id: number,
  database: Database.Database = getDb(),
): Content | null {
  const row = database
    .prepare<[number], ContentRow>(
      `SELECT id, kind, slug, lang, title, summary, body_md, payload, status, version, published_at, created_at, updated_at
       FROM contents
       WHERE id = ?`,
    )
    .get(id);

  return row ? toContent(row) : null;
}

export function upsertContent(
  input: UpsertContentInput,
  database: Database.Database = getDb(),
): Content {
  const lang = input.lang ?? 'zh';
  const summary = input.summary ?? null;
  const bodyMd = input.bodyMd ?? null;
  const payload = input.payload ?? '{}';
  const author = input.author ?? null;
  const note = input.note ?? null;
  const now = Date.now();

  // 内容与修订快照必须同生共死：只有一条落库就等于丢失可回溯的历史。
  const run = database.transaction((): Content => {
    const existing = database
      .prepare<[ContentKind, string, ContentLang], { id: number; version: number }>(
        'SELECT id, version FROM contents WHERE kind = ? AND slug = ? AND lang = ?',
      )
      .get(input.kind, input.slug, lang);

    let id: number;
    let version: number;

    if (existing) {
      id = existing.id;
      version = existing.version + 1;
      database
        .prepare<[string, string | null, string | null, string, number, number, number]>(
          `UPDATE contents
           SET title = ?, summary = ?, body_md = ?, payload = ?, version = ?, updated_at = ?
           WHERE id = ?`,
        )
        .run(input.title, summary, bodyMd, payload, version, now, id);
    } else {
      version = 1;
      const info = database
        .prepare<
          [
            ContentKind,
            string,
            ContentLang,
            string,
            string | null,
            string | null,
            string,
            number,
            number,
          ]
        >(
          `INSERT INTO contents (kind, slug, lang, title, summary, body_md, payload, status, version, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', 1, ?, ?)`,
        )
        .run(input.kind, input.slug, lang, input.title, summary, bodyMd, payload, now, now);
      id = Number(info.lastInsertRowid);
    }

    const content = getContentById(id, database);
    if (!content) {
      throw new Error('upsertContent: 写入后读取内容失败');
    }

    insertRevision(database, id, version, JSON.stringify(content), author, note, now);
    return content;
  });

  return run();
}

export function setContentStatus(
  id: number,
  status: ContentStatus,
  database: Database.Database = getDb(),
): boolean {
  const now = Date.now();

  const run = database.transaction((): boolean => {
    const info = database
      .prepare<[ContentStatus, ContentStatus, number, number, number]>(
        `UPDATE contents
         SET status = ?,
             published_at = CASE WHEN ? = 'published' THEN ? ELSE published_at END,
             updated_at = ?
         WHERE id = ?`,
      )
      .run(status, status, now, now, id);

    if (info.changes === 0) {
      return false;
    }

    writeAuditLog(
      {
        actor: 'admin',
        action: 'content.status',
        target: `contents:${id}`,
        detail: status,
      },
      database,
    );
    return true;
  });

  return run();
}

export function listRevisions(
  contentId: number,
  database: Database.Database = getDb(),
): ContentRevision[] {
  const rows = database
    .prepare<[number], RevisionRow>(
      `SELECT id, content_id, version, snapshot, author, note, created_at
       FROM content_revisions
       WHERE content_id = ?
       ORDER BY version DESC`,
    )
    .all(contentId);

  return rows.map(toRevision);
}

export function restoreRevision(
  contentId: number,
  version: number,
  database: Database.Database = getDb(),
): Content | null {
  const now = Date.now();

  const run = database.transaction((): Content | null => {
    const revision = database
      .prepare<[number, number], { snapshot: string }>(
        'SELECT snapshot FROM content_revisions WHERE content_id = ? AND version = ?',
      )
      .get(contentId, version);
    if (!revision) {
      return null;
    }

    const current = database
      .prepare<[number], { version: number }>('SELECT version FROM contents WHERE id = ?')
      .get(contentId);
    if (!current) {
      return null;
    }

    const snapshot = JSON.parse(revision.snapshot) as Partial<Content>;
    // 版本号只增不退：回滚是"再写一版"，历史链才不会被改写。
    const nextVersion = current.version + 1;

    database
      .prepare<[string, string | null, string | null, string, number, number, number]>(
        `UPDATE contents
         SET title = ?, summary = ?, body_md = ?, payload = ?, version = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(
        typeof snapshot.title === 'string' ? snapshot.title : '',
        snapshot.summary ?? null,
        snapshot.bodyMd ?? null,
        typeof snapshot.payload === 'string' ? snapshot.payload : '{}',
        nextVersion,
        now,
        contentId,
      );

    const content = getContentById(contentId, database);
    if (!content) {
      return null;
    }

    insertRevision(
      database,
      contentId,
      nextVersion,
      JSON.stringify(content),
      null,
      `restore:v${version}`,
      now,
    );
    writeAuditLog(
      {
        actor: 'admin',
        action: 'content.restore',
        target: `contents:${contentId}`,
        detail: `v${version} -> v${nextVersion}`,
      },
      database,
    );

    return content;
  });

  return run();
}

export function listMedia(
  contentId?: number,
  database: Database.Database = getDb(),
): MediaAsset[] {
  const rows =
    contentId === undefined
      ? database
          .prepare<[], MediaRow>(
            `SELECT id, content_id, path, mime, bytes, sha256, caption, created_at
             FROM media
             ORDER BY id DESC`,
          )
          .all()
      : database
          .prepare<[number], MediaRow>(
            `SELECT id, content_id, path, mime, bytes, sha256, caption, created_at
             FROM media
             WHERE content_id = ?
             ORDER BY id DESC`,
          )
          .all(contentId);

  return rows.map(toMediaAsset);
}

export function addMedia(
  input: AddMediaInput,
  database: Database.Database = getDb(),
): MediaAsset {
  const createdAt = Date.now();
  const info = database
    .prepare<[number | null, string, string, number, string | null, string | null, number]>(
      `INSERT INTO media (content_id, path, mime, bytes, sha256, caption, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      input.contentId ?? null,
      input.path,
      input.mime,
      input.bytes,
      input.sha256 ?? null,
      input.caption ?? null,
      createdAt,
    );

  return {
    id: Number(info.lastInsertRowid),
    contentId: input.contentId ?? null,
    path: input.path,
    mime: input.mime,
    bytes: input.bytes,
    sha256: input.sha256 ?? null,
    caption: input.caption ?? null,
    createdAt,
  };
}
