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
import { existsSync, readFileSync } from 'node:fs';
import { join, extname, relative, basename } from 'node:path';
import { stripComments } from './strip-comments';

const ROOT = process.cwd();
const CHARSET = join(ROOT, 'app', 'fonts', 'charset.txt');
/** serif 专用字符集（标题/引文字符 + 全部非 CJK 兜底）。 */
const CHARSET_SERIF = join(ROOT, 'app', 'fonts', 'charset-serif.txt');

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

/**
 * serif 字符集守卫：必须存在、且必须是全量字符集的子集。
 *
 * 为什么不能像 sans 那样对全文做「源字符 ⊆ 字符集」的比对：serif 只渲染标题与引文，
 * 哪些字会进 serif 是运行时排版决定的，静态源码扫不出来。所以 serif 字符集由
 * scripts/collect-serif-charset.mjs 在浏览器里实扫得到并提交。
 * 这里守两条底线：
 *   1. 文件存在；
 *   2. 它是 charset.txt 的子集（不可能出现全量字符集里没有的字）。
 * 新增标题文案后请重跑 collect-serif-charset + subset-fonts（docs/FONTS.md 有说明）。
 */
// 收集 content 下 MDX 标题行里的汉字（.prose-site 的 h2/h3 用 serif 渲染）。
async function mdxHeadingHan(): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const walk = async (dir: string): Promise<void> => {
    if (!existsSync(dir)) return;
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (entry.name.endsWith('.mdx')) {
        const lines = (await readFile(full, 'utf8')).split('\n');
        for (let i = 0; i < lines.length; i += 1) {
          const line = lines[i];
          if (line !== undefined && /^#{1,6}\s/.test(line)) {
            for (const ch of line) {
              if (/[\u4e00-\u9fff]/.test(ch) && !out.has(ch)) {
                out.set(ch, `${relative(ROOT, full)}:${String(i + 1)}`);
              }
            }
          }
        }
      }
    }
  };
  await walk(join(ROOT, 'content'));
  return out;
}

function checkSerifCharset(covered: Set<string>): void {
  if (!existsSync(CHARSET_SERIF)) {
    console.error(`✗ 缺少 ${relative(ROOT, CHARSET_SERIF)}：serif 会用全量字符集或缺失字形。`);
    console.error('  修法：node scripts/collect-serif-charset.mjs && node --import ./scripts/ts-resolve.mjs scripts/subset-fonts.ts');
    process.exit(1);
  }
  const serif = new Set(readFileSync(CHARSET_SERIF, 'utf8'));
  const outside = [...serif].filter((ch) => !covered.has(ch));
  if (outside.length > 0) {
    console.error(`✗ charset-serif.txt 里有 ${String(outside.length)} 个字符不在 charset.txt 里：${outside.slice(0, 20).join('')}`);
    console.error('  修法：重跑 collect-charset.ts → collect-serif-charset.mjs → subset-fonts.ts');
    process.exit(1);
  }
  console.log(`✓ serif 字符集 ${String(serif.size)} 个字符（全量 ${String(covered.size)} 的 ${((serif.size / covered.size) * 100).toFixed(0)}%），是 charset.txt 的子集`);
}

/**
 * MDX 标题守卫：`.prose-site` 的 h2/h3 用 serif 渲染，所以**标题行里的汉字必须都在
 * charset-serif.txt 里**。这是 R4-1 的教训——serif 子集曾漏掉 6 篇新闻标题里的 16 个字，
 * 页面不报错、只是那些字回退成 SimSun（一句里混两种 serif）。
 * 运行时的字体回退检测只能靠浏览器；这条静态检查至少能把「标题」这一类固定场景守住。
 */
async function checkSerifHeadings(): Promise<void> {
  if (!existsSync(CHARSET_SERIF)) return;
  const serif = new Set(readFileSync(CHARSET_SERIF, 'utf8'));
  const headings = await mdxHeadingHan();
  const missing: [string, string][] = [];
  for (const [ch, where] of headings) {
    if (!serif.has(ch)) missing.push([ch, where]);
  }
  if (missing.length === 0) {
    console.log(`✓ MDX 标题用到的 ${String(headings.size)} 个汉字都在 serif 子集里`);
    return;
  }
  console.error(`✗ 有 ${String(missing.length)} 个 MDX 标题汉字不在 charset-serif.txt 里（会回退成系统 serif）：`);
  for (const [ch, where] of missing.slice(0, 20)) {
    console.error(`    ${JSON.stringify(ch)}  ${where}`);
  }
  console.error('  修法：pnpm fonts:charset && pnpm fonts:serif && pnpm fonts:subset');
  process.exit(1);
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
    checkSerifCharset(covered);
    await checkSerifHeadings();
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
