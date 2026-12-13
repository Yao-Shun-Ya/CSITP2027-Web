import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type Database from 'better-sqlite3';
import { createDatabase } from '../lib/server/db-core';
import { runMigrations } from '../lib/server/migrations';
import {
  createGuestbookEntry,
  deleteGuestbook,
  getReactionSummary,
  listGuestbook,
  markGuestbookRead,
  moderateGuestbook,
  toggleReaction,
} from '../lib/server/repositories/guestbook';

const MIGRATIONS_DIR = path.resolve(fileURLToPath(import.meta.url), '../../db/migrations');

function createTestDatabase(): Database.Database {
  const database = createDatabase(':memory:');
  runMigrations(database, MIGRATIONS_DIR);
  return database;
}

test('留言：创建后默认 pending 且未读', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const entry = createGuestbookEntry(
    {
      displayName: '张三',
      affiliation: '川北医学院',
      message: '很有启发',
      ipHash: 'ip-a',
    },
    database,
  );

  assert.equal(entry.status, 'pending');
  assert.equal(entry.isRead, false);
  assert.equal(entry.approvedAt, null);

  const listed = listGuestbook({}, database);
  assert.equal(listed.total, 1);
  assert.equal(listed.items[0]?.displayName, '张三');
  assert.equal(listed.items[0]?.reactionCount, 0);
});

test('留言：审核、已读、删除', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const entry = createGuestbookEntry(
    { displayName: '李四', message: '待审核', ipHash: 'ip-b' },
    database,
  );

  assert.equal(moderateGuestbook(entry.id, 'approved', database), true);
  const approved = listGuestbook({ status: 'approved' }, database);
  assert.equal(approved.total, 1);
  assert.equal(typeof approved.items[0]?.approvedAt, 'number');

  assert.equal(markGuestbookRead(entry.id, true, database), true);
  assert.equal(listGuestbook({}, database).items[0]?.isRead, true);
  assert.equal(markGuestbookRead(entry.id, false, database), true);
  assert.equal(listGuestbook({}, database).items[0]?.isRead, false);

  assert.equal(moderateGuestbook(999, 'rejected', database), false);
  assert.equal(markGuestbookRead(999, true, database), false);

  assert.equal(deleteGuestbook(entry.id, database), true);
  assert.equal(listGuestbook({}, database).total, 0);
  assert.equal(deleteGuestbook(entry.id, database), false);
});

test('留言：reaction 去重与 toggle', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const entry = createGuestbookEntry(
    { displayName: '王五', message: '点赞测试', ipHash: 'ip-c' },
    database,
  );

  assert.deepEqual(
    toggleReaction(
      { targetType: 'guestbook', targetId: entry.id, emoji: 'like', ipHash: 'ip-c' },
      database,
    ),
    { added: true },
  );
  assert.deepEqual(
    toggleReaction(
      { targetType: 'guestbook', targetId: entry.id, emoji: 'like', ipHash: 'ip-c' },
      database,
    ),
    { added: false },
  );
  assert.deepEqual(
    toggleReaction(
      { targetType: 'guestbook', targetId: entry.id, emoji: 'like', ipHash: 'ip-d' },
      database,
    ),
    { added: true },
  );

  const summary = getReactionSummary('guestbook', [entry.id], database);
  assert.deepEqual(summary[entry.id], { like: 1, insight: 0, repro: 0, question: 0 });

  // 唯一约束兜底：并发写入同一 (target, emoji, ip) 不会产生第二行。
  const duplicate = database.prepare(
    'INSERT INTO reactions (target_type, target_id, emoji, ip_hash, created_at) VALUES (?, ?, ?, ?, ?)',
  );
  assert.throws(
    () => duplicate.run('guestbook', entry.id, 'like', 'ip-d', Date.now()),
    /UNIQUE constraint failed/,
  );

  assert.deepEqual(getReactionSummary('guestbook', [], database), {});
  assert.deepEqual(getReactionSummary('guestbook', [999], database), {
    999: { like: 0, insight: 0, repro: 0, question: 0 },
  });
});

test('留言：sort=top 按 reaction 总数降序', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const first = createGuestbookEntry(
    { displayName: '甲', message: '第一条', ipHash: 'ip-1' },
    database,
  );
  const second = createGuestbookEntry(
    { displayName: '乙', message: '第二条', ipHash: 'ip-2' },
    database,
  );

  for (const ipHash of ['ip-1', 'ip-2', 'ip-3']) {
    toggleReaction(
      { targetType: 'guestbook', targetId: second.id, emoji: 'like', ipHash },
      database,
    );
  }
  toggleReaction(
    { targetType: 'guestbook', targetId: first.id, emoji: 'insight', ipHash: 'ip-1' },
    database,
  );

  const byNew = listGuestbook({ sort: 'new' }, database);
  assert.deepEqual(
    byNew.items.map((item) => item.id),
    [second.id, first.id],
  );

  const byTop = listGuestbook({ sort: 'top' }, database);
  assert.deepEqual(
    byTop.items.map((item) => item.id),
    [second.id, first.id],
  );
  assert.equal(byTop.items[0]?.reactionCount, 3);
  assert.equal(byTop.items[1]?.reactionCount, 1);
});

test('留言：删除时连带清掉 reaction', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const entry = createGuestbookEntry(
    { displayName: '赵六', message: '连带删除', ipHash: 'ip-e' },
    database,
  );
  toggleReaction(
    { targetType: 'guestbook', targetId: entry.id, emoji: 'repro', ipHash: 'ip-e' },
    database,
  );

  deleteGuestbook(entry.id, database);
  assert.deepEqual(getReactionSummary('guestbook', [entry.id], database)[entry.id], {
    like: 0,
    insight: 0,
    repro: 0,
    question: 0,
  });
});
