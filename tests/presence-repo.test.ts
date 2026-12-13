import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type Database from 'better-sqlite3';
import { createDatabase } from '../lib/server/db-core';
import { runMigrations } from '../lib/server/migrations';
import {
  clearStale,
  countActive,
  listActive,
  removePresence,
  touchPresence,
} from '../lib/server/repositories/presence';

const MIGRATIONS_DIR = path.resolve(fileURLToPath(import.meta.url), '../../db/migrations');
const WINDOW_MS = 90_000;

function createTestDatabase(): Database.Database {
  const database = createDatabase(':memory:');
  runMigrations(database, MIGRATIONS_DIR);
  return database;
}

test('在线：touch 同一会话是 upsert，不同会话分别计数', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const now = Date.now();
  touchPresence('s1', '/pulse', 'CN', now, database);
  touchPresence('s2', '/research', null, now, database);
  assert.equal(countActive(WINDOW_MS, database), 2);

  touchPresence('s1', '/guestbook', 'CN', now + 1000, database);
  assert.equal(countActive(WINDOW_MS, database), 2);

  const active = listActive(WINDOW_MS, 10, database);
  assert.equal(active.length, 2);
  const latest = active[0];
  assert.ok(latest);
  assert.equal(latest.sessionId, 's1');
  assert.equal(latest.path, '/guestbook');
  assert.equal(latest.country, 'CN');
});

test('在线：listActive 受 limit 约束', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const now = Date.now();
  for (let index = 0; index < 5; index += 1) {
    touchPresence(`s${index}`, '/', null, now + index, database);
  }

  assert.equal(countActive(WINDOW_MS, database), 5);
  assert.equal(listActive(WINDOW_MS, 2, database).length, 2);
});

test('在线：clearStale 清理窗口外会话，removePresence 精确删除', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const now = Date.now();
  touchPresence('fresh', '/', null, now, database);
  touchPresence('stale', '/', null, now - 10 * WINDOW_MS, database);

  assert.equal(countActive(WINDOW_MS, database), 1);
  assert.equal(clearStale(WINDOW_MS, database), 1);
  assert.equal(countActive(WINDOW_MS, database), 1);

  assert.equal(removePresence('fresh', database), true);
  assert.equal(removePresence('fresh', database), false);
  assert.equal(countActive(WINDOW_MS, database), 0);
});
