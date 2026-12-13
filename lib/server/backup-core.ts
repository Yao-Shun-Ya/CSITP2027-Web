import fs from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';
import { DEFAULT_BACKUP_KEEP_DAYS } from '../shared/constants';

export function resolveBackupDir(): string {
  const configured = process.env.DB_BACKUP_DIR?.trim();
  if (!configured) {
    return path.join(/* turbopackIgnore: true */ process.cwd(), 'db', 'backups');
  }
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(/* turbopackIgnore: true */ process.cwd(), configured);
}

export async function backupDatabase(
  database: Database.Database,
  databasePath: string,
  backupDir = resolveBackupDir(),
): Promise<string> {
  fs.mkdirSync(backupDir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const baseName = path.basename(databasePath, path.extname(databasePath));
  const destination = path.join(backupDir, `${baseName}-${timestamp}.db`);

  try {
    await database.backup(destination);
  } catch (error) {
    // 失败时清掉半截目标文件，避免截断备份与真实备份混在一起
    fs.rmSync(destination, { force: true });
    throw error;
  }
  return destination;
}

export function pruneBackups(
  backupDir: string,
  keepDays = DEFAULT_BACKUP_KEEP_DAYS,
): string[] {
  if (!fs.existsSync(backupDir)) {
    return [];
  }

  const cutoff = Date.now() - keepDays * 24 * 60 * 60 * 1000;
  const removed: string[] = [];

  for (const entry of fs.readdirSync(backupDir)) {
    if (!entry.endsWith('.db')) {
      continue;
    }

    const fullPath = path.join(backupDir, entry);
    const stats = fs.statSync(fullPath);
    if (stats.isFile() && stats.mtimeMs < cutoff) {
      fs.rmSync(fullPath, { force: true });
      removed.push(entry);
    }
  }

  return removed;
}
