import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createDatabase } from '../lib/server/db-core';
import { getPendingMigrations, runMigrations } from '../lib/server/migrations';

const MIGRATIONS_DIR = path.resolve(fileURLToPath(import.meta.url), '../../db/migrations');

const EXPECTED_TABLES = [
  'audit_log',
  'content_revisions',
  'contents',
  'daily_stats',
  'events',
  'guestbook',
  'media',
  'presence',
  'reactions',
  'schema_migrations',
];

test('迁移：首次应用三份 SQL，重复执行幂等', () => {
  const database = createDatabase(':memory:');
  try {
    assert.equal(getPendingMigrations(database, MIGRATIONS_DIR).length, 3);

    const first = runMigrations(database, MIGRATIONS_DIR);
    assert.deepEqual(first, ['0001_content', '0002_guestbook', '0003_analytics']);

    assert.deepEqual(getPendingMigrations(database, MIGRATIONS_DIR), []);
    assert.deepEqual(runMigrations(database, MIGRATIONS_DIR), []);
  } finally {
    database.close();
  }
});

test('迁移：业务表全部建出', () => {
  const database = createDatabase(':memory:');
  try {
    runMigrations(database, MIGRATIONS_DIR);

    const rows = database
      .prepare<[], { name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
      )
      .all();
    const names = rows.map((row) => row.name);

    for (const table of EXPECTED_TABLES) {
      assert.ok(names.includes(table), `缺少表 ${table}`);
    }
  } finally {
    database.close();
  }
});

test('迁移：schema_migrations 记录版本与应用时间', () => {
  const database = createDatabase(':memory:');
  try {
    runMigrations(database, MIGRATIONS_DIR);

    const rows = database
      .prepare<[], { version: string; applied_at: number }>(
        'SELECT version, applied_at FROM schema_migrations ORDER BY version',
      )
      .all();

    assert.deepEqual(
      rows.map((row) => row.version),
      ['0001_content', '0002_guestbook', '0003_analytics'],
    );
    for (const row of rows) {
      assert.ok(row.applied_at > 0);
    }
  } finally {
    database.close();
  }
});
