import { DEFAULT_EVENT_RETENTION_DAYS } from '../lib/shared/constants';
import { createDatabase } from '../lib/server/db-core';
import { pruneOldEvents } from '../lib/server/repositories/analytics';

function resolveRetentionDays(): number {
  const raw = process.env.EVENT_RETENTION_DAYS?.trim();
  if (!raw) {
    return DEFAULT_EVENT_RETENTION_DAYS;
  }

  const parsed = Number.parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_EVENT_RETENTION_DAYS;
}

function main(): void {
  const retentionDays = resolveRetentionDays();
  const database = createDatabase();

  try {
    const removed = pruneOldEvents(retentionDays, database);
    console.log(`Pruned ${removed} rows older than ${retentionDays} days.`);
  } finally {
    database.close();
  }
}

main();
