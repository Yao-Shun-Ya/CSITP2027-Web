import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type Database from 'better-sqlite3';
import { createDatabase } from '../lib/server/db-core';
import { runMigrations } from '../lib/server/migrations';
import { listContents, listRevisions } from '../lib/server/repositories/content';
import {
  archiveContent,
  publishContent,
  restoreContentVersion,
  saveDraft,
} from '../lib/server/services/content-service';

/**
 * `/admin/content` 新建/编辑入口背后的 service 层契约（AUDIT_eng.md 第四节：
 * 「saveContentAction 无调用方 + 后台无新建入口」的回归）。
 *
 * 后台表单 → `saveContentAction` → `saveDraft`：新建时 `version=1 / status=draft / lang=zh`，
 * 同一 `kind + slug + lang` 再保存即编辑（版本号 +1、追加修订快照）；随后可发布、归档、回滚。
 * 这里直接对 in-memory SQLite 调 service（与 tests/content-repo.test.ts 同一风格）。
 */

const MIGRATIONS_DIR = path.resolve(fileURLToPath(import.meta.url), '../../db/migrations');

function createTestDatabase(): Database.Database {
  const database = createDatabase(':memory:');
  runMigrations(database, MIGRATIONS_DIR);
  return database;
}

test('内容服务：saveDraft 新建草稿（后台新建入口路径），默认 zh、version=1、status=draft 并出现在清单', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const result = saveDraft(
    {
      kind: 'paper',
      slug: 'audit-contract',
      title: '  契约化审计  ',
      summary: '  一句话摘要  ',
      bodyMd: '# 正文',
    },
    database,
  );
  assert.ok(result.ok, '合法输入应保存成功');

  const created = result.data;
  assert.equal(created.kind, 'paper');
  assert.equal(created.slug, 'audit-contract');
  assert.equal(created.title, '契约化审计', '标题两端空白应被 trim');
  assert.equal(created.summary, '一句话摘要');
  assert.equal(created.bodyMd, '# 正文');
  assert.equal(created.lang, 'zh');
  assert.equal(created.status, 'draft');
  assert.equal(created.version, 1);
  assert.equal(created.publishedAt, null);

  // 新草稿在清单里（/admin/content 的 readContents 走 listContents）。
  const listed = listContents({ limit: 100 }, database);
  assert.equal(listed.total, 1);
  assert.equal(listed.items[0]?.id, created.id);
  assert.equal(listed.items[0]?.status, 'draft');
  assert.equal(listRevisions(created.id, database).length, 1);
});

test('内容服务：同 kind+slug+lang 再保存即编辑（版本号 +1、追加修订）；换 lang 才另建记录', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const first = saveDraft({ kind: 'news', slug: 'draft-1', title: '第一版', bodyMd: 'v1 正文' }, database);
  assert.ok(first.ok);

  const second = saveDraft(
    { kind: 'news', slug: 'draft-1', title: '第二版', summary: '新摘要', bodyMd: 'v2 正文', note: '编辑说明' },
    database,
  );
  assert.ok(second.ok);
  assert.equal(second.data.id, first.data.id, '同键保存应更新同一条记录');
  assert.equal(second.data.version, 2);
  assert.equal(second.data.title, '第二版');
  assert.equal(second.data.summary, '新摘要');
  assert.equal(second.data.bodyMd, 'v2 正文');
  assert.equal(second.data.status, 'draft');
  assert.equal(listContents({ limit: 100 }, database).total, 1);

  const revisions = listRevisions(first.data.id, database);
  assert.deepEqual(
    revisions.map((revision) => revision.version),
    [2, 1],
  );
  assert.equal((JSON.parse(revisions[1]?.snapshot ?? '{}') as { title?: string }).title, '第一版');

  // 语言是键的一部分：换 en 是另一条记录（后台编辑表单因此锁定 kind/slug、保留原 lang）。
  const english = saveDraft({ kind: 'news', slug: 'draft-1', lang: 'en', title: 'Draft 1' }, database);
  assert.ok(english.ok);
  assert.notEqual(english.data.id, first.data.id);
  assert.equal(english.data.version, 1);
  assert.equal(listContents({ limit: 100 }, database).total, 2);
});

test('内容服务：新建后可按后台既有能力发布、归档、回滚（版本只增不退）', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const created = saveDraft({ kind: 'milestone', slug: 'm-draft', title: '初稿标题', bodyMd: 'v1' }, database);
  assert.ok(created.ok);
  const id = created.data.id;
  assert.equal(created.data.status, 'draft');

  const edited = saveDraft({ kind: 'milestone', slug: 'm-draft', title: '改过的标题', bodyMd: 'v2' }, database);
  assert.ok(edited.ok);
  assert.equal(edited.data.version, 2);

  const published = publishContent(id, database);
  assert.ok(published.ok);
  assert.equal(published.data.status, 'published');
  assert.equal(typeof published.data.publishedAt, 'number');

  const archived = archiveContent(id, database);
  assert.ok(archived.ok);
  assert.equal(archived.data.status, 'archived');

  const restored = restoreContentVersion(id, 1, database);
  assert.ok(restored.ok);
  assert.equal(restored.data.title, '初稿标题');
  assert.equal(restored.data.bodyMd, 'v1');
  assert.equal(restored.data.version, 3, '回滚是再写一版，版本号继续递增');
  assert.equal(listRevisions(id, database).length, 3);

  // 回滚后仍可再次发布回清单。
  const republished = publishContent(id, database);
  assert.ok(republished.ok);
  assert.equal(republished.data.status, 'published');

  const missing = restoreContentVersion(id, 99, database);
  assert.equal(missing.ok, false);
  if (!missing.ok) {
    assert.equal(missing.error.code, 'NOT_FOUND');
  }
});

test('内容服务：saveDraft 校验非法 slug/标题/长度，失败时不落库', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const invalidInputs: Array<{ label: string; input: Parameters<typeof saveDraft>[0] }> = [
    { label: '大写/空格 slug', input: { kind: 'paper', slug: 'Bad Slug', title: '标题' } },
    { label: '中文 slug', input: { kind: 'paper', slug: '中文标识', title: '标题' } },
    { label: '连字符开头 slug', input: { kind: 'paper', slug: '-leading', title: '标题' } },
    { label: '空 slug', input: { kind: 'paper', slug: '   ', title: '标题' } },
    { label: '空标题', input: { kind: 'paper', slug: 'ok-slug', title: '   ' } },
    { label: '标题超长', input: { kind: 'paper', slug: 'ok-slug', title: '长'.repeat(201) } },
    { label: '摘要超长', input: { kind: 'paper', slug: 'ok-slug', title: '标题', summary: '长'.repeat(501) } },
    { label: 'slug 超长', input: { kind: 'paper', slug: 'a'.repeat(81), title: '标题' } },
  ];

  for (const { label, input } of invalidInputs) {
    const result = saveDraft(input, database);
    assert.equal(result.ok, false, `${label} 应被拒绝`);
    if (!result.ok) {
      assert.equal(result.error.code, 'VALIDATION', `${label} 应返回 VALIDATION`);
    }
  }

  // 只允许四种 kind（与后台表单/类型一致）。
  const invalidKind = saveDraft(
    { kind: 'video' as Parameters<typeof saveDraft>[0]['kind'], slug: 'ok-slug', title: '标题' },
    database,
  );
  assert.equal(invalidKind.ok, false);

  // 所有校验失败都不应写入任何内容或修订。
  assert.equal(listContents({ limit: 100 }, database).total, 0);
  const databaseAfter = database.prepare<[], { total: number }>('SELECT COUNT(*) AS total FROM content_revisions').get();
  assert.equal(databaseAfter?.total, 0);
});
