import type Database from 'better-sqlite3';
import type {
  AnalyticsEvent,
  AnalyticsOverview,
  ContentHeatItem,
  EventType,
} from '../../shared/types';
import { getDb } from '../db';

interface EventRow {
  id: number;
  type: EventType;
  path: string;
  referrer: string | null;
  country: string | null;
  region: string | null;
  device: string | null;
  ip_hash: string;
  target: string | null;
  created_at: number;
}

interface OverviewTotalsRow {
  pageviews: number | null;
  uniques: number | null;
  downloads: number | null;
  verifies: number | null;
}

interface SeriesRow {
  day: string;
  pageviews: number | null;
  uniques: number | null;
  downloads: number | null;
}

interface CsvRow {
  day: string;
  pageviews: number | null;
  uniques: number | null;
  downloads: number | null;
  verifies: number | null;
  outbound: number | null;
}

export interface RecordEventInput {
  type: EventType;
  path: string;
  referrer?: string | null;
  country?: string | null;
  region?: string | null;
  device?: string | null;
  ipHash: string;
  target?: string | null;
  createdAt?: number;
}

export interface TimeRange {
  from: number;
  to: number;
}

export interface ContentHeatOptions extends TimeRange {
  limit?: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const TOP_LIMIT = 10;

function toEvent(row: EventRow): AnalyticsEvent {
  return {
    id: row.id,
    type: row.type,
    path: row.path,
    referrer: row.referrer,
    country: row.country,
    region: row.region,
    device: row.device,
    ipHash: row.ip_hash,
    target: row.target,
    createdAt: row.created_at,
  };
}

function toDayString(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

function startOfUtcDay(timestamp: number): number {
  return Math.floor(timestamp / DAY_MS) * DAY_MS;
}

function escapeCsvField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function recordEvent(
  input: RecordEventInput,
  database: Database.Database = getDb(),
): AnalyticsEvent {
  const createdAt = input.createdAt ?? Date.now();
  const referrer = input.referrer ?? null;
  const country = input.country ?? null;
  const region = input.region ?? null;
  const device = input.device ?? null;
  const target = input.target ?? null;
  const day = toDayString(createdAt);
  const dayStart = startOfUtcDay(createdAt);

  // 事件与日聚合同事务：统计面板与原始事件永远对得上。
  const run = database.transaction((): AnalyticsEvent => {
    // 先判重再写入，否则新插入的这条会把自己算成"今天已见过"。
    const seen = database
      .prepare<[EventType, string, string, number], { hit: number }>(
        `SELECT 1 AS hit FROM events
         WHERE type = ? AND path = ? AND ip_hash = ? AND created_at >= ?
         LIMIT 1`,
      )
      .get(input.type, input.path, input.ipHash, dayStart);

    const info = database
      .prepare<
        [EventType, string, string | null, string | null, string | null, string | null, string, string | null, number]
      >(
        `INSERT INTO events (type, path, referrer, country, region, device, ip_hash, target, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.type,
        input.path,
        referrer,
        country,
        region,
        device,
        input.ipHash,
        target,
        createdAt,
      );

    database
      .prepare<[string, string, EventType, number]>(
        `INSERT INTO daily_stats (day, path, type, views, uniques)
         VALUES (?, ?, ?, 1, ?)
         ON CONFLICT(day, path, type)
         DO UPDATE SET views = views + 1, uniques = uniques + excluded.uniques`,
      )
      .run(day, input.path, input.type, seen ? 0 : 1);

    return {
      id: Number(info.lastInsertRowid),
      type: input.type,
      path: input.path,
      referrer,
      country,
      region,
      device,
      ipHash: input.ipHash,
      target,
      createdAt,
    };
  });

  return run();
}

export function getOverview(
  range: TimeRange,
  database: Database.Database = getDb(),
): AnalyticsOverview {
  const totalsRow = database
    .prepare<[number, number], OverviewTotalsRow>(
      `SELECT
         SUM(CASE WHEN type = 'pageview' THEN 1 ELSE 0 END) AS pageviews,
         COUNT(DISTINCT CASE WHEN type = 'pageview' THEN ip_hash END) AS uniques,
         SUM(CASE WHEN type = 'download' THEN 1 ELSE 0 END) AS downloads,
         SUM(CASE WHEN type = 'verify' THEN 1 ELSE 0 END) AS verifies
       FROM events
       WHERE created_at >= ? AND created_at <= ?`,
    )
    .get(range.from, range.to);

  const seriesRows = database
    .prepare<[number, number], SeriesRow>(
      `SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch') AS day,
              SUM(CASE WHEN type = 'pageview' THEN 1 ELSE 0 END) AS pageviews,
              COUNT(DISTINCT CASE WHEN type = 'pageview' THEN ip_hash END) AS uniques,
              SUM(CASE WHEN type = 'download' THEN 1 ELSE 0 END) AS downloads
       FROM events
       WHERE created_at >= ? AND created_at <= ?
       GROUP BY day
       ORDER BY day ASC`,
    )
    .all(range.from, range.to);

  const topPaths = database
    .prepare<[number, number, number], { path: string; views: number }>(
      `SELECT path, COUNT(*) AS views
       FROM events
       WHERE type = 'pageview' AND created_at >= ? AND created_at <= ?
       GROUP BY path
       ORDER BY views DESC, path ASC
       LIMIT ?`,
    )
    .all(range.from, range.to, TOP_LIMIT);

  const topReferrers = database
    .prepare<[number, number, number], { referrer: string; count: number }>(
      `SELECT referrer, COUNT(*) AS count
       FROM events
       WHERE referrer IS NOT NULL AND referrer <> '' AND created_at >= ? AND created_at <= ?
       GROUP BY referrer
       ORDER BY count DESC, referrer ASC
       LIMIT ?`,
    )
    .all(range.from, range.to, TOP_LIMIT);

  const countries = database
    .prepare<[number, number, number], { country: string; count: number }>(
      `SELECT COALESCE(country, 'unknown') AS country, COUNT(*) AS count
       FROM events
       WHERE created_at >= ? AND created_at <= ?
       GROUP BY country
       ORDER BY count DESC, country ASC
       LIMIT ?`,
    )
    .all(range.from, range.to, TOP_LIMIT);

  const devices = database
    .prepare<[number, number, number], { device: string; count: number }>(
      `SELECT COALESCE(device, 'unknown') AS device, COUNT(*) AS count
       FROM events
       WHERE created_at >= ? AND created_at <= ?
       GROUP BY device
       ORDER BY count DESC, device ASC
       LIMIT ?`,
    )
    .all(range.from, range.to, TOP_LIMIT);

  return {
    totals: {
      pageviews: totalsRow?.pageviews ?? 0,
      uniques: totalsRow?.uniques ?? 0,
      downloads: totalsRow?.downloads ?? 0,
      verifies: totalsRow?.verifies ?? 0,
    },
    series: seriesRows.map((row) => ({
      day: row.day,
      pageviews: row.pageviews ?? 0,
      uniques: row.uniques ?? 0,
      downloads: row.downloads ?? 0,
    })),
    topPaths: topPaths.map((row) => ({ path: row.path, views: row.views })),
    topReferrers: topReferrers.map((row) => ({ referrer: row.referrer, count: row.count })),
    countries: countries.map((row) => ({ country: row.country, count: row.count })),
    devices: devices.map((row) => ({ device: row.device, count: row.count })),
  };
}

export function getContentHeat(
  options: ContentHeatOptions,
  database: Database.Database = getDb(),
): ContentHeatItem[] {
  const limit = Math.min(Math.max(Math.trunc(options.limit ?? TOP_LIMIT), 1), 100);

  const rows = database
    .prepare<[number, number, number], { path: string; views: number; uniques: number }>(
      `SELECT path, COUNT(*) AS views, COUNT(DISTINCT ip_hash) AS uniques
       FROM events
       WHERE type = 'pageview' AND created_at >= ? AND created_at <= ?
       GROUP BY path
       ORDER BY views DESC, path ASC
       LIMIT ?`,
    )
    .all(options.from, options.to, limit);

  return rows.map((row) => ({ path: row.path, views: row.views, uniques: row.uniques }));
}

export function getRecentEvents(
  limit = 20,
  database: Database.Database = getDb(),
): AnalyticsEvent[] {
  const rows = database
    .prepare<[number], EventRow>(
      `SELECT id, type, path, referrer, country, region, device, ip_hash, target, created_at
       FROM events
       ORDER BY created_at DESC, id DESC
       LIMIT ?`,
    )
    .all(Math.min(Math.max(Math.trunc(limit), 1), 200));

  return rows.map(toEvent);
}

export function pruneOldEvents(
  retentionDays: number,
  database: Database.Database = getDb(),
): number {
  const cutoff = Date.now() - retentionDays * DAY_MS;

  const run = database.transaction((): number => {
    const events = database
      .prepare<[number]>('DELETE FROM events WHERE created_at < ?')
      .run(cutoff);
    const presence = database
      .prepare<[number]>('DELETE FROM presence WHERE last_seen < ?')
      .run(cutoff);
    return events.changes + presence.changes;
  });

  return run();
}

export function exportCsv(
  range: TimeRange,
  database: Database.Database = getDb(),
): string {
  const rows = database
    .prepare<[number, number], CsvRow>(
      `SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch') AS day,
              SUM(CASE WHEN type = 'pageview' THEN 1 ELSE 0 END) AS pageviews,
              COUNT(DISTINCT CASE WHEN type = 'pageview' THEN ip_hash END) AS uniques,
              SUM(CASE WHEN type = 'download' THEN 1 ELSE 0 END) AS downloads,
              SUM(CASE WHEN type = 'verify' THEN 1 ELSE 0 END) AS verifies,
              SUM(CASE WHEN type = 'outbound' THEN 1 ELSE 0 END) AS outbound
       FROM events
       WHERE created_at >= ? AND created_at <= ?
       GROUP BY day
       ORDER BY day ASC`,
    )
    .all(range.from, range.to);

  const lines = ['day,pageviews,uniques,downloads,verifies,outbound'];
  for (const row of rows) {
    lines.push(
      [
        escapeCsvField(row.day),
        String(row.pageviews ?? 0),
        String(row.uniques ?? 0),
        String(row.downloads ?? 0),
        String(row.verifies ?? 0),
        String(row.outbound ?? 0),
      ].join(','),
    );
  }

  return lines.join('\n');
}
