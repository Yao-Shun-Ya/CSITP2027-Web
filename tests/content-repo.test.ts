import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type Database from 'better-sqlite3';
import { createDatabase } from '../lib/server/db-core';
import { runMigrations } from '../lib/server/migrations';
import { listAuditLog } from '../lib/server/repositories/audit';
import {
  addMedia,
  getContentById,
  getContentBySlug,
  listContents,
  listMedia,
  listRevisions,
  restoreRevision,
  setContentStatus,
  upsertContent,
} from '../lib/server/repositories/content';
import type { Content } from '../lib/shared/types';

const MIGRATIONS_DIR = path.resolve(fileURLToPath(import.meta.url), '../../db/migrations');

function createTestDatabase(): Database.Database {
  const database = createDatabase(':memory:');
  runMigrations(database, MIGRATIONS_DIR);
  return database;
}

test('内容：upsert 新建时 version=1、status=draft，并写首条修订', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const created = upsertContent(
    {
      kind: 'paper',
      slug: 'audit-contract',
      title: '契约化审计',
      summary: '摘要',
      bodyMd: '# v1',
      author: 'admin',
    },
    database,
  );

  assert.equal(created.version, 1);
  assert.equal(created.status, 'draft');
  assert.equal(created.lang, 'zh');
  assert.equal(created.publishedAt, null);

  const revisions = listRevisions(created.id, database);
  assert.equal(revisions.length, 1);
  const first = revisions[0];
  assert.ok(first);
  assert.equal(first.version, 1);
  assert.equal(first.author, 'admin');
  assert.equal((JSON.parse(first.snapshot) as Content).title, '契约化审计');
});

test('内容：upsert 已存在键时版本号递增并追加快照', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const first = upsertContent(
    { kind: 'paper', slug: 'same-key', title: '第一版', bodyMd: 'v1' },
    database,
  );
  const second = upsertContent(
    { kind: 'paper', slug: 'same-key', title: '第二版', bodyMd: 'v2', note: '修订说明' },
    database,
  );

  assert.equal(second.id, first.id);
  assert.equal(second.version, 2);
  assert.equal(second.title, '第二版');
  assert.equal(second.createdAt, first.createdAt);

  const revisions = listRevisions(second.id, database);
  assert.equal(revisions.length, 2);
  assert.deepEqual(
    revisions.map((revision) => revision.version),
    [2, 1],
  );
  const oldest = revisions[1];
  assert.ok(oldest);
  assert.equal((JSON.parse(oldest.snapshot) as Content).title, '第一版');
});

test('内容：restoreRevision 回退内容但版本号继续递增', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const created = upsertContent(
    { kind: 'news', slug: 'restore-case', title: '原始标题', bodyMd: 'v1 正文' },
    database,
  );
  upsertContent(
    { kind: 'news', slug: 'restore-case', title: '改过的标题', bodyMd: 'v2 正文' },
    database,
  );

  const restored = restoreRevision(created.id, 1, database);
  assert.ok(restored);
  assert.equal(restored.title, '原始标题');
  assert.equal(restored.bodyMd, 'v1 正文');
  assert.equal(restored.version, 3);
  assert.equal(listRevisions(created.id, database).length, 3);

  const audit = listAuditLog(20, database);
  assert.ok(audit.some((entry) => entry.action === 'content.restore'));

  assert.equal(restoreRevision(created.id, 99, database), null);
});

test('内容：setContentStatus 发布时写 published_at 与审计', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const created = upsertContent({ kind: 'milestone', slug: 'm1', title: '里程碑' }, database);
  assert.equal(setContentStatus(created.id, 'published', database), true);

  const published = getContentById(created.id, database);
  assert.ok(published);
  assert.equal(published.status, 'published');
  assert.equal(typeof published.publishedAt, 'number');

  const audit = listAuditLog(20, database);
  assert.ok(
    audit.some((entry) => entry.action === 'content.status' && entry.detail === 'published'),
  );

  assert.equal(setContentStatus(999_999, 'archived', database), false);
});

test('内容：listContents 按 kind/status/lang 过滤并给出总数', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const paper = upsertContent({ kind: 'paper', slug: 'p1', title: '论文' }, database);
  upsertContent({ kind: 'paper', slug: 'p2', lang: 'en', title: 'Paper' }, database);
  upsertContent({ kind: 'figure', slug: 'f1', title: '图' }, database);
  setContentStatus(paper.id, 'published', database);

  const all = listContents({}, database);
  assert.equal(all.total, 3);
  assert.equal(all.items.length, 3);

  const papers = listContents({ kind: 'paper' }, database);
  assert.equal(papers.total, 2);

  const published = listContents({ status: 'published' }, database);
  assert.equal(published.total, 1);
  assert.equal(published.items[0]?.id, paper.id);

  const english = listContents({ lang: 'en' }, database);
  assert.equal(english.total, 1);
  assert.equal(english.items[0]?.slug, 'p2');

  const paged = listContents({ limit: 1, offset: 1 }, database);
  assert.equal(paged.items.length, 1);
  assert.equal(paged.total, 3);
});

test('内容：getContentBySlug / getContentById 命中与未命中', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const created = upsertContent({ kind: 'figure', slug: 'fig-1', title: '图 1' }, database);

  const bySlug = getContentBySlug('figure', 'fig-1', 'zh', database);
  assert.ok(bySlug);
  assert.equal(bySlug.id, created.id);

  assert.equal(getContentBySlug('figure', 'fig-1', 'en', database), null);
  assert.equal(getContentBySlug('figure', 'missing', 'zh', database), null);
  assert.equal(getContentById(123_456, database), null);
});

test('内容：media 增查按内容过滤', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const content = upsertContent({ kind: 'figure', slug: 'fig-2', title: '图 2' }, database);
  const asset = addMedia(
    {
      contentId: content.id,
      path: 'public/figures/fig-2.png',
      mime: 'image/png',
      bytes: 2048,
      sha256: 'abc',
      caption: '图注',
    },
    database,
  );

  assert.equal(asset.contentId, content.id);
  assert.equal(listMedia(content.id, database).length, 1);
  assert.equal(listMedia(undefined, database).length, 1);
  assert.equal(listMedia(999, database).length, 0);
});
