import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { backupDatabase } from '../lib/server/backup-core';
import { resolveDatabasePath } from '../lib/server/db-core';

const APP_NAME = process.env.PM2_APP_NAME?.trim() || 'csitp2027-web';

const USAGE = [
  'Usage: pnpm db:restore -- --file <backup.db> --yes [--allow-online]',
  '',
  '  --file <path>     要恢复的备份文件（必填；必须是 pnpm db:backup 生成的 .db）',
  '  --yes             确认覆盖当前数据库（必填）',
  '  --allow-online    跳过「pm2 应用仍在运行」检查（不推荐；在线覆盖正在使用的库可能损坏数据）',
  '',
  '恢复前请先停服务：pm2 stop ' + APP_NAME,
].join('\n');

interface RestoreOptions {
  backupPath: string;
  confirmed: boolean;
  allowOnline: boolean;
}

type ParseResult = { ok: true; options: RestoreOptions } | { ok: false; message?: string };

function parseArgs(argv: string[]): ParseResult {
  let backupPath: string | undefined;
  let confirmed = false;
  let allowOnline = false;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === undefined) {
      continue;
    }

    if (arg === '--help' || arg === '-h') {
      return { ok: false };
    }

    if (arg === '--yes') {
      confirmed = true;
      continue;
    }

    if (arg === '--allow-online') {
      allowOnline = true;
      continue;
    }

    if (arg === '--file' || arg.startsWith('--file=')) {
      let value: string | undefined;
      if (arg === '--file') {
        const next = argv[index + 1];
        if (next === undefined || next.startsWith('--')) {
          return { ok: false, message: '--file 缺少数值（缺少备份文件路径）' };
        }
        value = next;
        index += 1;
      } else {
        value = arg.slice('--file='.length);
      }

      if (!value || value.trim().length === 0) {
        return { ok: false, message: '--file 缺少数值（缺少备份文件路径）' };
      }
      if (backupPath !== undefined) {
        return { ok: false, message: '--file 只能指定一次' };
      }
      backupPath = value.trim();
      continue;
    }

    // 位置参数容易被误写成 `pnpm db:restore -- <backup> --yes`（旧文档写法），给出明确提示。
    if (!arg.startsWith('-')) {
      return {
        ok: false,
        message: `不接受位置参数 '${arg}'；请使用 --file ${arg} --yes（见 docs/DEPLOY.md 第五节「恢复」）`,
      };
    }

    return { ok: false, message: `未知参数：${arg}` };
  }

  if (!backupPath || !confirmed) {
    const missing: string[] = [];
    if (!backupPath) {
      missing.push('--file <backup.db>');
    }
    if (!confirmed) {
      missing.push('--yes');
    }
    return { ok: false, message: `缺少必填参数：${missing.join('、')}` };
  }

  return { ok: true, options: { backupPath, confirmed, allowOnline } };
}

function assertFileExists(filePath: string, label: string): void {
  let stats: fs.Stats;
  try {
    stats = fs.statSync(filePath);
  } catch {
    throw new Error(`${label}不存在：${filePath}`);
  }
  if (!stats.isFile()) {
    throw new Error(`${label}不是普通文件：${filePath}`);
  }
  if (stats.size === 0) {
    throw new Error(`${label}为空文件（0 字节），拒绝恢复：${filePath}`);
  }
}

/**
 * 只读打开并做 `PRAGMA integrity_check`；校验完清理本次只读打开顺手生成的 -wal/-shm。
 * 备份本身不完整时绝不覆盖当前库——坏备份覆盖好库是最难恢复的事故。
 */
function assertIntegrity(filePath: string, label: string): void {
  const sidecars = [`${filePath}-wal`, `${filePath}-shm`];
  const existed = sidecars.map((sidecar) => fs.existsSync(sidecar));

  let check: Database.Database;
  try {
    check = new Database(filePath, { readonly: true, fileMustExist: true });
  } catch (error) {
    throw new Error(`${label}无法作为 SQLite 数据库打开：${error instanceof Error ? error.message : String(error)}`);
  }

  try {
    let row: { integrity_check?: string } | undefined;
    try {
      row = check
        .prepare<[], { integrity_check: string }>('PRAGMA integrity_check')
        .get();
    } catch (error) {
      throw new Error(`${label}完整性检查失败：${error instanceof Error ? error.message : String(error)}`);
    }
    if (row?.integrity_check !== 'ok') {
      throw new Error(`${label} integrity_check 未通过：${row?.integrity_check ?? 'unknown'}`);
    }
  } finally {
    check.close();
    // 只读打开 WAL 库会顺手生成 -wal/-shm，校验完就清掉，别把垃圾留在备份目录/目标目录。
    sidecars.forEach((sidecar, index) => {
      if (!existed[index]) {
        fs.rmSync(sidecar, { force: true });
      }
    });
  }
}

/**
 * 检测 pm2 里本应用是否还在运行。返回 null 表示未运行、无 pm2 或无法判断（本地环境）。
 * 恢复必须离线：在线覆盖正在被 SQLite 连接使用的库文件 + 删除 WAL/SHM，轻则读到旧页，
 * 重则 `database disk image is malformed`。依赖 pm2 的在线状态，而不是猜端口。
 */
function findOnlineApp(): string | null {
  let raw: string;
  try {
    raw = execFileSync('pm2', ['jlist'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
    });
  } catch {
    // 本地没有 pm2 / pm2 daemon 未启动：没有可检测到的在线应用。
    return null;
  }

  try {
    const list = JSON.parse(raw) as unknown;
    if (!Array.isArray(list)) {
      return null;
    }
    for (const item of list) {
      if (typeof item !== 'object' || item === null) {
        continue;
      }
      const record = item as { name?: unknown; pm2_env?: { status?: unknown } };
      if (record.name !== APP_NAME) {
        continue;
      }
      const status = record.pm2_env?.status;
      if (status === 'online' || status === 'launching') {
        return APP_NAME;
      }
    }
  } catch {
    // jlist 输出不可解析：保守地当作无法判断。
  }
  return null;
}

function roundStamp(): string {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

/** 给 `<db>.broken-<ts>` / `<db>.replaced-<ts>` 生成不冲突的路径。 */
function uniqueSiblingPath(base: string): string {
  let candidate = base;
  let counter = 1;
  while (fs.existsSync(candidate) || fs.existsSync(`${candidate}-wal`) || fs.existsSync(`${candidate}-shm`)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

/**
 * 把当前库连同 -wal/-shm 一起改名保留（同一目录内 rename，原子且不丢数据）。
 *
 * 关键：绝不能只覆盖 `.db` 而留下旧 `-wal`/`-shm`——SQLite 下次打开会把旧 WAL 里的帧
 * 重放到恢复后的库上，直接损坏新库。所以 WAL/SHM 必须跟旧库一起移走，而不是留在原地。
 * 返回移走后的主库路径；没有旧库时返回 null。
 */
function moveCurrentDatabaseAside(databasePath: string, stamp: string, backupSucceeded: boolean): string | null {
  const primary = `${databasePath}${backupSucceeded ? '.replaced-' : '.broken-'}${stamp}`;
  const destination = uniqueSiblingPath(primary);

  const moved: string[] = [];
  for (const suffix of ['', '-wal', '-shm']) {
    const source = `${databasePath}${suffix}`;
    if (!fs.existsSync(source)) {
      continue;
    }
    const target = `${destination}${suffix}`;
    fs.renameSync(source, target);
    moved.push(target);
  }

  if (moved.length === 0) {
    return null;
  }

  console.log(`当前库已移走保留（含 WAL/SHM）：${moved.join(', ')}`);
  return destination;
}

/** 把备份复制到目标路径：先写临时文件 + fsync，再 rename 原子替换。 */
function installBackup(backupPath: string, databasePath: string): void {
  const directory = path.dirname(databasePath);
  fs.mkdirSync(directory, { recursive: true });

  const tempPath = `${databasePath}.restoring-${process.pid}-${Date.now()}`;
  try {
    fs.copyFileSync(backupPath, tempPath);

    // 尽量确保数据落盘后再替换（避免「rename 成功但内容是半截」）。
    const fd = fs.openSync(tempPath, 'r+');
    try {
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }

    fs.renameSync(tempPath, databasePath);
  } catch (error) {
    fs.rmSync(tempPath, { force: true });
    throw error;
  }

  // 恢复后的库必须是「单文件 + 无旧 WAL/SHM」状态；旧 sidecar 已在 moveCurrentDatabaseAside 移走，
  // 这里再兜底清一次（例如目标本来不存在但目录里残留了同名 sidecar）。
  for (const suffix of ['-wal', '-shm']) {
    fs.rmSync(`${databasePath}${suffix}`, { force: true });
  }
}

async function main(): Promise<void> {
  const parsed = parseArgs(process.argv.slice(2));
  if (!parsed.ok) {
    if (parsed.message) {
      console.error(parsed.message);
      console.error('');
    }
    console.error(USAGE);
    process.exit(parsed.message === undefined ? 0 : 1);
  }

  const { backupPath, allowOnline } = parsed.options;
  const resolvedBackupPath = path.resolve(backupPath);

  assertFileExists(resolvedBackupPath, '备份文件');

  // 先确认备份本身完好，再动当前库。
  assertIntegrity(resolvedBackupPath, '备份文件');

  // 强制离线：生产由 pm2 托管，在线恢复会覆盖正在使用的库并被旧 WAL/连接污染。
  const onlineApp = allowOnline ? null : findOnlineApp();
  if (onlineApp !== null) {
    console.error(`检测到 pm2 应用 ${onlineApp} 仍在运行。恢复前请先停服务：`);
    console.error(`  pm2 stop ${onlineApp}`);
    console.error('恢复完成后再启动。若确认要在线恢复（不推荐），追加 --allow-online。');
    process.exit(1);
  }

  const databasePath = resolveDatabasePath();
  if (path.resolve(databasePath) === resolvedBackupPath) {
    throw new Error('备份文件与目标数据库是同一个文件，拒绝恢复');
  }

  const stamp = roundStamp();
  const hadCurrent = fs.existsSync(databasePath);
  let safetyBackup: string | null = null;
  let safetyError: unknown = null;

  if (hadCurrent) {
    // 安全备份当前库：库损坏/只读/备份目录不可写时这里会失败——不能因此卡死恢复流程。
    //
    // 这里用 `new Database` 而不是 createDatabase()：后者先建连接再设 journal_mode，
    // 坏库会在 pragma 处抛错且不关闭连接（Windows 上旧文件被占用 → 后续 rename EBUSY）。
    // 自行打开并保证 finally close()，坏库分支才能干净地移走旧库。
    try {
      const current = new Database(databasePath, { fileMustExist: true, timeout: 5000 });
      try {
        safetyBackup = await backupDatabase(current, databasePath);
      } finally {
        current.close();
      }
      console.log(`当前库安全备份：${safetyBackup}`);
    } catch (error) {
      safetyError = error;
      console.warn(
        `警告：当前库安全备份失败（${error instanceof Error ? error.message : String(error)}）。`,
      );
      console.warn('将跳过安全备份，把旧库连同 WAL/SHM 改名保留后继续恢复（坏库时这是预期分支）。');
    }
  } else {
    console.log(`当前没有数据库文件（${databasePath}），直接恢复。`);
  }

  // 无论安全备份成功与否，都把旧库连同 WAL/SHM 移走：保证新库旁边没有旧 sidecar。
  let movedTo: string | null = null;
  if (hadCurrent) {
    movedTo = moveCurrentDatabaseAside(databasePath, stamp, safetyBackup !== null);
    if (movedTo === null) {
      console.warn('旧库在移动前已消失（可能被其他进程删除），继续恢复。');
    }
  }

  installBackup(resolvedBackupPath, databasePath);

  // 落盘后再校验一次目标文件，确认复制完整（坏备份已在校验阶段拦截）。
  assertIntegrity(databasePath, '恢复后的数据库');

  console.log(`Restored ${databasePath} from ${resolvedBackupPath}`);
  if (safetyError !== null) {
    console.warn(
      `注意：本次未生成安全备份；旧库本身保留在 ${movedTo ?? '(已不存在)'} 供取证/人工修复。`,
    );
  }
  console.log('恢复不会自动启动服务。请手动启动并做冒烟：');
  console.log(`  pm2 start /opt/csitp2027/current/ecosystem.config.cjs`);
  console.log('  curl -fsS http://127.0.0.1:3000/api/health');
  console.log('  curl -fsS -o /dev/null -w "%{http_code}\\n" http://127.0.0.1:3000/login');
}

main().catch((error: unknown) => {
  console.error('Restore failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
