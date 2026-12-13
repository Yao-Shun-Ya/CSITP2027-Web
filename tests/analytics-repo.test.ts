import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type Database from 'better-sqlite3';
import { createDatabase } from '../lib/server/db-core';
import { runMigrations } from '../lib/server/migrations';
import {
  exportCsv,
  getContentHeat,
  getOverview,
  getRecentEvents,
  pruneOldEvents,
  recordEvent,
} from '../lib/server/repositories/analytics';
import { touchPresence } from '../lib/server/repositories/presence';

const MIGRATIONS_DIR = path.resolve(fileURLToPath(import.meta.url), '../../db/migrations');
const DAY_MS = 24 * 60 * 60 * 1000;
const BASE = Date.UTC(2026, 11, 7, 12, 0, 0);

function createTestDatabase(): Database.Database {
  const database = createDatabase(':memory:');
  runMigrations(database, MIGRATIONS_DIR);
  return database;
}

function readDailyStats(database: Database.Database): {
  day: string;
  path: string;
  type: string;
  views: number;
  uniques: number;
}[] {
  return database
    .prepare<[], { day: string; path: string; type: string; views: number; uniques: number }>(
      'SELECT day, path, type, views, uniques FROM daily_stats ORDER BY day, path, type',
    )
    .all();
}

test('埋点：recordEvent 同时写 events 与 daily_stats', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const event = recordEvent(
    {
      type: 'pageview',
      path: '/research',
      referrer: 'https://example.com',
      country: 'CN',
      region: 'SC',
      device: 'desktop',
      ipHash: 'ip-a',
      createdAt: BASE,
    },
    database,
  );

  assert.ok(event.id > 0);
  assert.equal(event.type, 'pageview');
  assert.equal(event.createdAt, BASE);

  const events = getRecentEvents(10, database);
  assert.equal(events.length, 1);
  assert.equal(events[0]?.path, '/research');
  assert.equal(events[0]?.country, 'CN');

  assert.deepEqual(readDailyStats(database), [
    { day: '2026-12-07', path: '/research', type: 'pageview', views: 1, uniques: 1 },
  ]);
});

test('埋点：同一 ipHash 当天只计一次 uniques', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  recordEvent({ type: 'pageview', path: '/pulse', ipHash: 'ip-a', createdAt: BASE }, database);
  recordEvent(
    { type: 'pageview', path: '/pulse', ipHash: 'ip-a', createdAt: BASE + 1000 },
    database,
  );
  recordEvent(
    { type: 'pageview', path: '/pulse', ipHash: 'ip-b', createdAt: BASE + 2000 },
    database,
  );

  assert.deepEqual(readDailyStats(database), [
    { day: '2026-12-07', path: '/pulse', type: 'pageview', views: 3, uniques: 2 },
  ]);
});

test('埋点：getOverview 聚合正确', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  recordEvent(
    {
      type: 'pageview',
      path: '/research',
      referrer: 'https://example.com',
      country: 'CN',
      device: 'desktop',
      ipHash: 'ip-a',
      createdAt: BASE,
    },
    database,
  );
  recordEvent(
    { type: 'pageview', path: '/research', country: 'CN', device: 'mobile', ipHash: 'ip-b', createdAt: BASE },
    database,
  );
  recordEvent(
    { type: 'download', path: '/artifacts', ipHash: 'ip-a', target: 'paper.pdf', createdAt: BASE },
    database,
  );
  recordEvent({ type: 'verify', path: '/verify', ipHash: 'ip-c', createdAt: BASE }, database);
  recordEvent(
    { type: 'pageview', path: '/news', country: 'US', device: 'desktop', ipHash: 'ip-a', createdAt: BASE - DAY_MS },
    database,
  );

  const overview = getOverview({ from: BASE - 2 * DAY_MS, to: BASE + DAY_MS }, database);

  assert.deepEqual(overview.totals, {
    pageviews: 3,
    uniques: 2,
    downloads: 1,
    verifies: 1,
  });
  assert.deepEqual(overview.series, [
    { day: '2026-12-06', pageviews: 1, uniques: 1, downloads: 0 },
    { day: '2026-12-07', pageviews: 2, uniques: 2, downloads: 1 },
  ]);
  assert.deepEqual(overview.topPaths, [
    { path: '/research', views: 2 },
    { path: '/news', views: 1 },
  ]);
  assert.deepEqual(overview.topReferrers, [{ referrer: 'https://example.com', count: 1 }]);
  assert.deepEqual(overview.countries, [
    { country: 'CN', count: 2 },
    { country: 'unknown', count: 2 },
    { country: 'US', count: 1 },
  ]);
  assert.deepEqual(overview.devices, [
    { device: 'desktop', count: 2 },
    { device: 'unknown', count: 2 },
    { device: 'mobile', count: 1 },
  ]);

  const heat = getContentHeat({ from: BASE - 2 * DAY_MS, to: BASE + DAY_MS, limit: 1 }, database);
  assert.deepEqual(heat, [{ path: '/research', views: 2, uniques: 2 }]);
});

test('埋点：exportCsv 输出每日聚合', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  recordEvent({ type: 'pageview', path: '/', ipHash: 'ip-a', createdAt: BASE }, database);
  recordEvent({ type: 'download', path: '/artifacts', ipHash: 'ip-a', createdAt: BASE }, database);

  const csv = exportCsv({ from: BASE - DAY_MS, to: BASE + DAY_MS }, database);
  const lines = csv.split('\n');

  assert.equal(lines[0], 'day,pageviews,uniques,downloads,verifies,outbound');
  assert.equal(lines[1], '2026-12-07,1,1,1,0,0');
  assert.equal(lines.length, 2);
});

test('埋点：pruneOldEvents 清理过期 events 与 presence', (t) => {
  const database = createTestDatabase();
  t.after(() => database.close());

  const now = Date.now();
  recordEvent(
    { type: 'pageview', path: '/old', ipHash: 'ip-a', createdAt: now - 200 * DAY_MS },
    database,
  );
  recordEvent({ type: 'pageview', path: '/new', ipHash: 'ip-a', createdAt: now }, database);
  touchPresence('stale-session', '/old', null, now - 200 * DAY_MS, database);
  touchPresence('fresh-session', '/new', null, now, database);

  const removed = pruneOldEvents(90, database);
  assert.equal(removed, 2);

  const events = getRecentEvents(10, database);
  assert.equal(events.length, 1);
  assert.equal(events[0]?.path, '/new');

  const presence = database
    .prepare<[], { session_id: string }>('SELECT session_id FROM presence')
    .all();
  assert.deepEqual(
    presence.map((row) => row.session_id),
    ['fresh-session'],
  );
});
