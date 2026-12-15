import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

/**
 * 工程质量收口的静态卫兵（不依赖构建/浏览器，随 `pnpm test:server` 跑）。
 *
 * 锁住本轮几处「很容易被下一次脚本/改动悄悄改回去」的交付：
 *  - `'use server'` 守卫真的接进了 `verify`，且 package.json 引用的脚本文件都在；
 *  - `public/papers/.gitkeep` 不再存在（`/papers/.gitkeep` 会 500）；
 *  - 公开 CSV 不再含本机 Windows 用户目录路径，manifest 的 bytes/sha256 与文件一致；
 *  - `next.config.ts` 不再下发已废弃的 `interest-cohort=()`；
 *  - `app/favicon.ico`（16/32 两帧）与 `app/apple-icon.png`（180×180）存在且格式正确。
 */

const ROOT = process.cwd();
const read = (relative: string): Buffer => readFileSync(path.join(ROOT, relative));

test('质量守卫：verify 链含 check:actions，且 package.json 引用的 scripts 文件都存在', () => {
  const pkg = JSON.parse(read('package.json').toString('utf8')) as { scripts?: Record<string, string> };
  const scripts = pkg.scripts ?? {};

  assert.equal(typeof scripts['check:actions'], 'string', 'package.json 缺少 check:actions 脚本');
  assert.ok(
    scripts['check:actions']?.includes('scripts/check-actions.ts'),
    'check:actions 应执行 scripts/check-actions.ts',
  );
  assert.ok(existsSync(path.join(ROOT, 'scripts/check-actions.ts')), 'scripts/check-actions.ts 不存在');

  const verify = scripts.verify ?? '';
  assert.match(verify, /pnpm check:actions/, 'verify 链未接入 check:actions');
  assert.ok(
    verify.indexOf('pnpm check:claims') < verify.indexOf('pnpm check:actions') &&
      verify.indexOf('pnpm check:actions') < verify.indexOf('pnpm check:fonts'),
    'check:actions 应排在 check:claims 与 check:fonts 之间',
  );

  for (const [name, command] of Object.entries(scripts)) {
    for (const match of command.matchAll(/(?:\.\/)?(scripts\/[A-Za-z0-9._/-]+)/g)) {
      const target = match[1];
      assert.ok(target !== undefined && existsSync(path.join(ROOT, target)), `脚本 ${name} 引用的 ${target ?? '?'} 不存在`);
    }
  }
});

test('质量守卫：public/papers 下不再有 .gitkeep', () => {
  assert.equal(existsSync(path.join(ROOT, 'public/papers/.gitkeep')), false, 'public/papers/.gitkeep 会以 500 暴露');
  const entries = readdirSync(path.join(ROOT, 'public/papers'));
  assert.equal(entries.includes('.gitkeep'), false, 'public/papers 下不应再有 .gitkeep');
});

test('质量守卫：公开 CSV 不含本机用户目录路径，manifest 的 bytes/sha256 与文件一致', () => {
  const csv = read('public/data/csv/harness_faults.csv');
  const text = csv.toString('utf8');

  // 不把本机用户名写进测试源码；只断言 Windows 用户目录/临时目录形态不再出现。
  assert.equal(/C:\\\\Users\\\\/.test(text), false, 'CSV 仍含 C:\\Users\\ 本机路径');
  assert.equal(/AppData\\\\Local\\\\Temp/.test(text), false, 'CSV 仍含 AppData\\Local\\Temp 本机路径');
  assert.equal(text.split('%TEMP%').length - 1, 5, 'CSV 里应有 5 处脱敏后的 %TEMP% 路径');
  assert.ok(text.endsWith('\r\n'), 'CSV 应保持原有 CRLF 行尾');

  const manifest = JSON.parse(read('public/data/manifest.json').toString('utf8')) as {
    csv: { file: string; bytes: number; rows: number; columns: string[]; sha256: string }[];
  };
  const entry = manifest.csv.find((item) => item.file === '/data/csv/harness_faults.csv');
  assert.ok(entry, 'manifest 缺少 harness_faults.csv 条目');
  assert.equal(entry.bytes, csv.byteLength, 'manifest bytes 与 CSV 实际大小不一致');
  assert.equal(
    entry.sha256,
    createHash('sha256').update(csv).digest('hex'),
    'manifest sha256 与 CSV 实际哈希不一致（改 CSV 后必须同步 manifest）',
  );
  assert.equal(entry.rows, 31);
  assert.equal(entry.columns.length, 16);
});

test('质量守卫：next.config.ts 不再下发 interest-cohort=()', () => {
  const config = read('next.config.ts').toString('utf8');
  assert.equal(config.includes('interest-cohort'), false, 'interest-cohort 已废弃，会触发 console warning');
  assert.match(config, /Permissions-Policy', value: 'camera=\(\), microphone=\(\), geolocation=\(\)'/, 'Permissions-Policy 应保留其余三项');
});

test('质量守卫：favicon.ico（16/32 两帧）与 apple-icon.png（180×180）存在且格式正确', () => {
  const ico = read('app/favicon.ico');
  assert.equal(ico.readUInt16LE(0), 0, 'ICO reserved');
  assert.equal(ico.readUInt16LE(2), 1, 'ICO type 应为 1');
  const count = ico.readUInt16LE(4);
  assert.equal(count, 2, 'favicon.ico 应含 16 与 32 两帧');
  const sizes = new Set<number>();
  for (let index = 0; index < count; index += 1) {
    const entry = 6 + index * 16;
    const width = ico.readUInt8(entry) === 0 ? 256 : ico.readUInt8(entry);
    const height = ico.readUInt8(entry + 1) === 0 ? 256 : ico.readUInt8(entry + 1);
    const bytes = ico.readUInt32LE(entry + 8);
    const offset = ico.readUInt32LE(entry + 12);
    assert.equal(width, height, 'ICO 帧应为正方形');
    sizes.add(width);
    assert.ok(bytes > 0 && offset + bytes <= ico.byteLength, 'ICO 帧数据越界');
    // 每帧是内嵌 PNG：校验 PNG 签名与 IHDR 尺寸。
    assert.equal(ico.subarray(offset, offset + 8).toString('hex'), '89504e470d0a1a0a', 'ICO 帧应为 PNG 编码');
    assert.equal(ico.readUInt32BE(offset + 16), width);
    assert.equal(ico.readUInt32BE(offset + 20), height);
  }
  assert.deepEqual([...sizes].sort((left, right) => left - right), [16, 32]);

  const apple = read('app/apple-icon.png');
  assert.equal(apple.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'apple-icon.png 应为 PNG');
  assert.equal(apple.readUInt32BE(16), 180, 'apple-icon.png 宽应为 180');
  assert.equal(apple.readUInt32BE(20), 180, 'apple-icon.png 高应为 180');
});

test('质量守卫：public 下不再有任何 .gitkeep，copy-assets 不会把它们或本机路径带回来', () => {
  const walk = (dir: string): string[] => {
    const out: string[] = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (entry.name === '.gitkeep') out.push(full);
    }
    return out;
  };
  assert.deepEqual(walk(path.join(ROOT, 'public')), [], 'public/ 下仍有 .gitkeep（会被静态服务当资源、访问 500）');

  const script = read('scripts/copy-assets.ts').toString('utf8');
  assert.match(script, /const GITKEEP_DIRS: readonly string\[\] = \[\];/, 'copy-assets 的 GITKEEP_DIRS 应为空');
  assert.match(script, /harness_faults\.csv/, 'copy-assets 应识别 harness_faults.csv');
  assert.match(script, /%TEMP%/, 'copy-assets 应对 harness_faults.csv 做本机临时目录脱敏');
});

test('质量守卫：字体分块资产齐备，且不再走 next/font', () => {
  assert.equal(existsSync(path.join(ROOT, 'app/fonts/index.ts')), false, '旧的 next/font 入口应已移除');
  const css = read('app/fonts/fonts.css').toString('utf8');
  const faces = css.split('@font-face').length - 1;
  assert.ok(faces >= 40, `fonts.css 的 @font-face 应 >=40 条（分块 + fallback + mono），实际 ${faces}`);
  assert.match(css, /unicode-range:/, '分块 @font-face 应带 unicode-range');

  const chunksDir = path.join(ROOT, 'app/fonts/chunks');
  const chunks = readdirSync(chunksDir).filter((name) => name.endsWith('.woff2'));
  // 2026-12-15（R5-1）：admin 路由纳入采集后重分块：sans 20 + serif 18 = 38 块（此前 46 块）；
  // 加上顶层 mono = 39 个 woff2。阈值取 35，防止分块被清空/大幅丢失。
  assert.ok(chunks.length >= 35, `app/fonts/chunks 应有 >=35 个 woff2，实际 ${chunks.length}`);
  for (const name of chunks) {
    const size = readFileSync(path.join(chunksDir, name)).byteLength;
    assert.ok(size > 500 && size < 400_000, `${name} 大小异常：${size}`);
  }

  const globals = read('app/globals.css').toString('utf8');
  assert.match(globals, /@import "\.\/fonts\/fonts\.css";/, 'globals.css 应引入生成的 fonts.css');
  const layout = read('app/layout.tsx').toString('utf8');
  assert.equal(layout.includes('fontVariables'), false, 'layout 不应再引用 next/font 的 fontVariables');
  assert.equal(layout.includes("from '@/app/fonts'"), false, 'layout 不应再 import app/fonts');
});
