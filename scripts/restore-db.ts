import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { backupDatabase } from '../lib/server/backup-core';
import { createDatabase, resolveDatabasePath } from '../lib/server/db-core';

function readOption(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  if (index < 0) {
    return undefined;
  }
  return process.argv[index + 1];
}

function assertIntegrity(backupPath: string): void {
  const sidecars = [`${backupPath}-wal`, `${backupPath}-shm`];
  const existed = sidecars.map((sidecar) => fs.existsSync(sidecar));

  const check = new Database(backupPath, { readonly: true });
  try {
    const row = check
      .prepare<[], { integrity_check: string }>('PRAGMA integrity_check')
      .get();
    if (row?.integrity_check !== 'ok') {
      throw new Error(`integrity_check 未通过：${row?.integrity_check ?? 'unknown'}`);
    }
  } finally {
    check.close();
    // 只读打开 WAL 库会顺手生成 -wal/-shm，校验完就清掉，别把垃圾留在备份目录。
    sidecars.forEach((sidecar, index) => {
      if (!existed[index]) {
        fs.rmSync(sidecar, { force: true });
      }
    });
  }
}

async function main(): Promise<void> {
  const backupPath = readOption('--file');
  const confirmed = process.argv.includes('--yes');

  if (!backupPath || !confirmed) {
    console.error(
      'Usage: pnpm db:restore -- --file <backup.db> --yes',
    );
    process.exit(1);
  }

  if (!fs.existsSync(backupPath)) {
    console.error(`Backup file not found: ${backupPath}`);
    process.exit(1);
  }

  // 先确认备份本身完好，再动当前库：坏备份覆盖好库是最难恢复的事故。
  assertIntegrity(backupPath);

  const databasePath = resolveDatabasePath();
  if (fs.existsSync(databasePath)) {
    const current = createDatabase(databasePath);
    try {
      const safetyBackup = await backupDatabase(current, databasePath);
      console.log(`Current database backed up to: ${safetyBackup}`);
    } finally {
      current.close();
    }
  }

  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  fs.copyFileSync(backupPath, databasePath);
  for (const suffix of ['-wal', '-shm']) {
    fs.rmSync(`${databasePath}${suffix}`, { force: true });
  }

  console.log(`Restored ${databasePath} from ${backupPath}`);
}

main().catch((error: unknown) => {
  console.error('Restore failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
