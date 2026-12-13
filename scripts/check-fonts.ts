/**
 * 字体字符集守卫：确认 `app/fonts/charset.txt` 与当前内容**没有漂移**。
 *
 * 为什么需要它：CJK 字体是**按字符集子集化**后提交进仓库的。
 * 一旦新增中文文案而忘记重跑 `fonts:charset` + `fonts:subset`，
 * 新字符不会报错，只会在浏览器里静默回退到系统字体 —— 同一段文字里出现两种字形，
 * 这是最隐蔽也最伤"专业感"的一类回归。把它做成一条可自动跑的检查，就不靠人记。
 *
 * 判据：当前内容实际用到的字符集合，必须是 charset.txt 的子集。
 * 若出现 charset.txt 里没有的字符 → 退出码 1，并列出缺的字与出处。
 *
 * 用法：
 *   node --import ./scripts/ts-resolve.mjs scripts/check-fonts.ts
 * 已挂进 `pnpm verify`。
 */
import { readdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, relative, basename } from 'node:path';
import { stripComments } from './strip-comments';

const ROOT = process.cwd();
const CHARSET = join(ROOT, 'app', 'fonts', 'charset.txt');

/** 与 collect-charset.ts 保持一致：扫描这些目录下的文本文件。 */
const SCAN_DIRS = ['content', 'messages', 'app', 'components', 'lib'];
const SCAN_EXT = new Set(['.json', '.mdx', '.md', '.ts', '.tsx']);
const SKIP_DIRS = new Set(['node_modules', '.next', 'public', '.git', 'data', 'db', '_review_20261214']);

/** 这些字符不参与比对：控制字符、零宽字符、以及 JS 里常见但不会渲染的符号。 */
function isIgnorable(code: number): boolean {
  return (
    code < 0x20 ||
    code === 0x7f ||
    (code >= 0x200b && code <= 0x200f) ||
    code === 0xfeff ||
    code === 0x00a0
  );
}

async function walk(dir: string, out: string[]): Promise<void> {
  if (!existsSync(dir)) {
    return;
  }
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) {
      continue;
    }
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full, out);
    } else if (SCAN_EXT.has(extname(entry.name))) {
      out.push(full);
    }
  }
}

async function main(): Promise<void> {
  if (!existsSync(CHARSET)) {
    console.error(`✗ 缺少 ${relative(ROOT, CHARSET)}。先跑 scripts/collect-charset.ts。`);
    process.exit(1);
  }

  const charset = await readFile(CHARSET, 'utf8');
  const covered = new Set(charset);

  const files: string[] = [];
  for (const sub of SCAN_DIRS) {
    await walk(join(ROOT, sub), files);
  }

  /** 记录缺失字符 → 第一次出现的位置（便于定位）。 */
  const missing = new Map<string, string>();

  for (const file of files) {
    const raw = await readFile(file, 'utf8');
    const ext = extname(file);
    const text = ext === '.ts' || ext === '.tsx' ? stripComments(basename(file), raw) : raw;
    let line = 1;
    for (const ch of text) {
      if (ch === '\n') {
        line += 1;
        continue;
      }
      const code = ch.codePointAt(0) ?? 0;
      if (isIgnorable(code) || covered.has(ch) || missing.has(ch)) {
        continue;
      }
      missing.set(ch, `${relative(ROOT, file)}:${String(line)}`);
    }
  }

  if (missing.size === 0) {
    console.log(`✓ 字体字符集已覆盖全部 ${String(files.length)} 个文本文件（charset.txt ${String(covered.size)} 个字符）`);
    return;
  }

  const list = [...missing.entries()].slice(0, 40);
  console.error(`✗ 有 ${String(missing.size)} 个字符不在字体子集里，会静默回退到系统字体：`);
  for (const [ch, where] of list) {
    console.error(`    ${JSON.stringify(ch)}  (U+${(ch.codePointAt(0) ?? 0).toString(16).toUpperCase()})  ${where}`);
  }
  if (missing.size > list.length) {
    console.error(`    …另有 ${String(missing.size - list.length)} 个`);
  }
  console.error('\n修法：');
  console.error('  node --import ./scripts/ts-resolve.mjs scripts/collect-charset.ts');
  console.error('  node --import ./scripts/ts-resolve.mjs scripts/subset-fonts.ts   # 需要 python + fonttools + brotli');
  process.exit(1);
}

await main();
