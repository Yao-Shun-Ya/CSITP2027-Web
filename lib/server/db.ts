import type Database from 'better-sqlite3';
import { createDatabase } from './db-core';
import { runMigrations } from './migrations';

// Next 开发模式会反复重建模块，连接挂在 globalThis 上避免同一进程重复打开同一个库。
const globalForDb = globalThis as unknown as {
  __csitpDb?: Database.Database;
};

export function getDb(): Database.Database {
  const cached = globalForDb.__csitpDb;
  if (cached) {
    return cached;
  }

  const database = createDatabase();
  runMigrations(database);
  globalForDb.__csitpDb = database;
  return database;
}

export function closeDb(): void {
  const current = globalForDb.__csitpDb;
  if (!current) {
    return;
  }

  try {
    current.close();
  } finally {
    delete globalForDb.__csitpDb;
  }
}
