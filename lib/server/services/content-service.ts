import type Database from 'better-sqlite3';
import { z } from 'zod';
import {
  CONTENT_KINDS,
  CONTENT_LANGS,
  CONTENT_SLUG_MAX,
  CONTENT_SUMMARY_MAX,
  CONTENT_TITLE_MAX,
} from '../../shared/constants';
import { err, ok, type Result } from '../../shared/result';
import type { Content, ContentStatus } from '../../shared/types';
import { getDb } from '../db';
import {
  getContentById,
  restoreRevision,
  setContentStatus,
  upsertContent,
  type UpsertContentInput,
} from '../repositories/content';

const draftSchema = z.object({
  kind: z.enum(CONTENT_KINDS),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(CONTENT_SLUG_MAX)
    .regex(/^[a-z0-9][a-z0-9-]*$/, 'slug 只能包含小写字母、数字与连字符'),
  lang: z.enum(CONTENT_LANGS).optional(),
  title: z.string().trim().min(1).max(CONTENT_TITLE_MAX),
  summary: z.string().trim().max(CONTENT_SUMMARY_MAX).nullish(),
  bodyMd: z.string().max(200_000).nullish(),
  payload: z.string().max(200_000).optional(),
  author: z.string().trim().max(60).nullish(),
  note: z.string().trim().max(200).nullish(),
});

function applyStatus(
  id: number,
  status: ContentStatus,
  database: Database.Database,
): Result<Content> {
  const existing = getContentById(id, database);
  if (!existing) {
    return err('NOT_FOUND', `内容 ${id} 不存在`);
  }

  setContentStatus(id, status, database);

  const updated = getContentById(id, database);
  if (!updated) {
    return err('NOT_FOUND', `内容 ${id} 不存在`);
  }
  return ok(updated);
}

export function saveDraft(
  input: UpsertContentInput,
  database: Database.Database = getDb(),
): Result<Content> {
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success) {
    return err('VALIDATION', parsed.error.issues[0]?.message ?? '内容不合法');
  }

  const data = parsed.data;
  return ok(
    upsertContent(
      {
        kind: data.kind,
        slug: data.slug,
        lang: data.lang,
        title: data.title,
        summary: data.summary ?? null,
        bodyMd: data.bodyMd ?? null,
        payload: data.payload,
        author: data.author ?? null,
        note: data.note ?? null,
      },
      database,
    ),
  );
}

export function publishContent(
  id: number,
  database: Database.Database = getDb(),
): Result<Content> {
  return applyStatus(id, 'published', database);
}

export function archiveContent(
  id: number,
  database: Database.Database = getDb(),
): Result<Content> {
  return applyStatus(id, 'archived', database);
}

export function restoreContentVersion(
  id: number,
  version: number,
  database: Database.Database = getDb(),
): Result<Content> {
  const content = restoreRevision(id, version, database);
  if (!content) {
    return err('NOT_FOUND', `内容 ${id} 的 v${version} 修订不存在`);
  }
  return ok(content);
}
