import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const DEFAULT_DATABASE_PATH = 'data/csitp2027.db';

export function resolveDatabasePath(): string {
  const configured = process.env.DATABASE_PATH?.trim() || DEFAULT_DATABASE_PATH;
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(/* turbopackIgnore: true */ process.cwd(), configured);
}

export function createDatabase(databasePath = resolveDatabasePath()): Database.Database {
  if (databasePath !== ':memory:') {
    fs.mkdirSync(path.dirname(/* turbopackIgnore: true */ databasePath), { recursive: true });
  }

  const database = new Database(databasePath);
  // WAL 让读写并发不互相阻塞；synchronous=NORMAL 在 WAL 下已足够安全且省掉每次 fsync。
  database.pragma('journal_mode = WAL');
  database.pragma('synchronous = NORMAL');
  database.pragma('busy_timeout = 5000');
  database.pragma('foreign_keys = ON');
  return database;
}
