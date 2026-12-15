/**
 * 字体守卫：字符集、分块、fonts.css、woff2、运行时触发、MDX 标题、fallback 指标的一致性。
 *
 * 为什么需要它：CJK 字体是**按字符集子集化并分块**后提交进仓库的。任何一环漂移都不会报错，
 * 只会在浏览器里静默回退到系统字体（同一段文字两种字形）或让页面白拉一个大块。
 * 这条检查在 `pnpm verify` 里，只依赖 Node（不需要 Python / 浏览器），守以下不变量：
 *
 *   A. 静态覆盖：content/messages/app/components/lib 里的每个字符都在 charset.txt 里，
 *      且 charset.txt 的每个可渲染字符都落在某个 sans 块里（逐字列出缺失 + 出处）。
 *   B. 分块完整性：每字（按家族）恰属一个块；块字符集文件 = 清单 count；woff2 文件存在且非空。
 *   C. fonts.css ↔ 清单 ↔ 块字符集：每个块一条 @font-face（family/weight/display/src/unicode-range 全对），
 *      没有多余/缺失的 @font-face；unicode-range 解码后与块字符集**逐字相等**。
 *   D. fallback 指标：两张 `* Fallback` 面（Arial + size-adjust）与清单/旧 next/font 值一致——
 *      CLS 全靠它，被改掉/删掉就失败。
 *   E. serif 边界：charset-serif.txt = serif 块并集；全部非汉字都在 serif 里（标点/拉丁兜底）；
 *      MDX 标题里的每个字符都在 serif 的运行块/heading 块里（不在 rest）；
 *      运行时 serif 字符也都不在 rest/heading 里。
 *   F. 运行时数据：route-charset.json 中 sans/serif 字符都落在「已用块」；
 *      rest / heading 块在实测路由上零触发；admin 块只兜「未被采样到的 admin 专属字」
 *      （admin 路由的隐藏文案可能渲染到它，公开路由不触发）；
 *      清单里的 triggerRoutes 与运行时数据重新模拟的结果一致（改了 route-charset 忘跑 split 会失败）。
 *   G. 全局样式：globals.css 引入 fonts.css，@theme 字体栈引用 CSITP Sans/Serif + Fallback。
 *
 * 修法（按顺序）：
 *   正文改动 → pnpm fonts:charset && pnpm fonts:split && pnpm fonts:subset
 *   标题/引文/图注/弹窗改动 → 先 pnpm fonts:serif（站点 + Edge CDP），再 split + subset
 *
 * 用法：
 *   node --import ./scripts/ts-resolve.mjs scripts/check-fonts.ts
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, extname, relative, basename } from 'node:path';
import { stripComments } from './strip-comments';

const ROOT = process.cwd();
const FONT_DIR = join(ROOT, 'app', 'fonts');
const CHARSET = join(FONT_DIR, 'charset.txt');
const CHARSET_SERIF = join(FONT_DIR, 'charset-serif.txt');
const MANIFEST = join(FONT_DIR, 'font-chunks.json');
const CSS = join(FONT_DIR, 'fonts.css');
const ROUTE_DATA = join(FONT_DIR, 'route-charset.json');
const GLOBALS = join(ROOT, 'app', 'globals.css');

/** 与 collect-charset.ts / split-fonts.mjs 保持一致：扫描这些目录下的文本文件。 */
const SCAN_DIRS = ['content', 'messages', 'app', 'components', 'lib'];
const SCAN_EXT = new Set(['.json', '.mdx', '.md', '.ts', '.tsx']);
const SKIP_DIRS = new Set(['node_modules', '.next', 'public', '.git', 'data', 'db', '_review_20261214']);

/** 不参与比对：控制字符、零宽字符、BOM、不换行空格（不会以可见字符渲染）。 */
function isIgnorable(code: number): boolean {
  return (
    code < 0x20 ||
    code === 0x7f ||
    (code >= 0x200b && code <= 0x200f) ||
    code === 0xfeff ||
    code === 0x00a0
  );
}
const isHan = (ch: string): boolean => {
  const c = ch.codePointAt(0) ?? 0;
  return (c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3400 && c <= 0x4dbf) || (c >= 0xf900 && c <= 0xfaff);
};

function fail(lines: string[]): never {
  for (const line of lines) console.error(line);
  process.exit(1);
}

async function walk(dir: string, out: string[]): Promise<void> {
  if (!existsSync(dir)) return;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    // 字体产物（charset/route-charset/font-chunks/fonts.css）不是站点文案，不能反过来被扫。
    if (relative(ROOT, full).replace(/\\/g, '/') === 'app/fonts') continue;
    if (entry.isDirectory()) await walk(full, out);
    else if (SCAN_EXT.has(extname(entry.name))) out.push(full);
  }
}

interface ChunkMeta {
  name: string;
  kind: string;
  charset: string;
  font: string;
  count: number;
  triggerRoutes: string[];
}
interface FamilyMeta {
  cssFamily: string;
  fallbackFamily: string;
  weight: string;
  /** mono 这类静态单文件：不参与分块/子集化。 */
  staticFile?: string;
  fallback: { src: string; ascentOverride: string; descentOverride: string; lineGapOverride: string; sizeAdjust: string };
  chunks: ChunkMeta[];
}
interface Manifest {
  features: string;
  families: Record<string, FamilyMeta>;
}
interface RouteRecord {
  route: string;
  lang: string;
  redirect?: boolean;
  sans?: string;
  serif?: string;
  mono?: string;
  dialogChars?: string;
}

const setOf = (s: string | Iterable<string>): Set<string> => new Set([...s]);
const sorted = (set: Iterable<string>): string[] => [...set].sort();
const sameSet = (a: Set<string>, b: Set<string>): boolean => a.size === b.size && [...a].every((x) => b.has(x));

/** 解析 `U+XXXX` / `U+XXXX-YYYY` 列表 → 码点集合。 */
function parseUnicodeRange(value: string): Set<number> | null {
  const out = new Set<number>();
  for (const raw of value.split(',')) {
    const m = /^\s*U\+([0-9a-fA-F]+)(?:-([0-9a-fA-F]+))?\s*$/.exec(raw);
    if (!m) return null;
    const start = parseInt(m[1] ?? '0', 16);
    const end = m[2] === undefined ? start : parseInt(m[2] ?? '0', 16);
    if (end < start) return null;
    for (let c = start; c <= end; c += 1) out.add(c);
  }
  return out;
}

function parseCssFaces(css: string): { family?: string; decls: Record<string, string> }[] {
  const faces: { family?: string; decls: Record<string, string> }[] = [];
  for (const m of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const decls: Record<string, string> = {};
    for (const part of (m[1] ?? '').split(';')) {
      const i = part.indexOf(':');
      if (i < 0) continue;
      decls[part.slice(0, i).trim().toLowerCase()] = part.slice(i + 1).trim();
    }
    const family = /^["']?([^"']+)["']?$/.exec(decls['font-family'] ?? '')?.[1];
    faces.push({ family, decls });
  }
  return faces;
}

/** 解析 content/**\/*.mdx 的标题行（`#`~`######`），与 split-fonts.mjs 的抽取规则一致。 */
async function mdxHeadingChars(): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const visit = async (dir: string): Promise<void> => {
    if (!existsSync(dir)) return;
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        await visit(full);
      } else if (entry.name.endsWith('.mdx')) {
        const lines = (await readFile(full, 'utf8')).split('\n');
        for (let i = 0; i < lines.length; i += 1) {
          const line = lines[i] ?? '';
          if (!/^#{1,6}\s/.test(line)) continue;
          for (const ch of line.replace(/^#{1,6}\s*/, '')) {
            const code = ch.codePointAt(0) ?? 0;
            if (!isIgnorable(code) && !out.has(ch)) out.set(ch, `${relative(ROOT, full)}:${String(i + 1)}`);
          }
        }
      }
    }
  };
  await visit(join(ROOT, 'content'));
  return out;
}

async function main(): Promise<void> {
  // ── 0) 必需文件 ───────────────────────────────────────────────────────────
  for (const file of [CHARSET, CHARSET_SERIF, MANIFEST, CSS, ROUTE_DATA, GLOBALS]) {
    if (!existsSync(file)) {
      fail([
        `✗ 缺少 ${relative(ROOT, file)}。`,
        '  修法：按 docs/FONTS.md 跑完整字体管线（fonts:charset → fonts:serif → fonts:split → fonts:subset）。',
      ]);
    }
  }
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8')) as Manifest;
  const routeData = JSON.parse(readFileSync(ROUTE_DATA, 'utf8')) as { routes: RouteRecord[] };
  const charset = readFileSync(CHARSET, 'utf8');
  const staticCovered = setOf(charset);
  const pages = routeData.routes.filter((r) => !r.redirect);

  // ── 1) 读块字符集 & 硬校验 ────────────────────────────────────────────────
  const chunkChars: Record<string, Map<string, Set<string>>> = {};
  const chunkKind: Record<string, Map<string, string>> = {};
  for (const [famKey, fam] of Object.entries(manifest.families)) {
    chunkChars[famKey] = new Map();
    chunkKind[famKey] = new Map();
    for (const chunk of fam.chunks) {
      const file = join(FONT_DIR, chunk.charset);
      if (!existsSync(file)) {
        fail([`✗ 缺少块字符集 ${chunk.charset}（${famKey}/${chunk.name}）。修法：fonts:split && fonts:subset`]);
      }
      const chars = setOf(readFileSync(file, 'utf8'));
      if (chars.size !== chunk.count) {
        fail([`✗ ${chunk.charset} 实际 ${String(chars.size)} 字，清单写 ${String(chunk.count)} 字。修法：fonts:split && fonts:subset`]);
      }
      if (chars.size === 0) fail([`✗ 块 ${famKey}/${chunk.name} 是空的。修法：fonts:split`]);
      const woff = join(FONT_DIR, chunk.font);
      if (!existsSync(woff)) {
        fail([`✗ 缺少 woff2 ${chunk.font}（${famKey}/${chunk.name}）。修法：fonts:subset`]);
      }
      if ((await stat(woff)).size < 500) {
        fail([`✗ ${chunk.font} 只有 ${String((await stat(woff)).size)} 字节，疑似空文件。修法：fonts:subset`]);
      }
      chunkChars[famKey].set(chunk.name, chars);
      chunkKind[famKey].set(chunk.name, chunk.kind);
    }
  }
  const sansUnion = new Set<string>();
  for (const set of chunkChars.sans?.values() ?? []) for (const ch of set) sansUnion.add(ch);
  const serifUnion = new Set<string>();
  for (const set of chunkChars.serif?.values() ?? []) for (const ch of set) serifUnion.add(ch);
  if (sansUnion.size === 0 || serifUnion.size === 0) fail(['✗ 清单里缺少 sans 或 serif 块。修法：fonts:split']);

  // ── A. 静态覆盖：源字符 ⊆ charset.txt ⊆ sans 块并集 ───────────────────────
  const files: string[] = [];
  for (const sub of SCAN_DIRS) await walk(join(ROOT, sub), files);
  const missingCharset = new Map<string, string>();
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
      if (isIgnorable(code) || staticCovered.has(ch) || missingCharset.has(ch)) continue;
      missingCharset.set(ch, `${relative(ROOT, file)}:${String(line)}`);
    }
  }
  if (missingCharset.size > 0) {
    const list = [...missingCharset.entries()].slice(0, 30);
    fail([
      `✗ 有 ${String(missingCharset.size)} 个字符不在 charset.txt 里（会静默回退到系统字体 / 或未进任何块）：`,
      ...list.map(([ch, where]) => `    ${JSON.stringify(ch)}  (U+${(ch.codePointAt(0) ?? 0).toString(16).toUpperCase()})  ${where}`),
      '  修法：pnpm fonts:charset && pnpm fonts:split && pnpm fonts:subset',
    ]);
  }
  const staticPrintable = new Set([...staticCovered].filter((ch) => !isIgnorable(ch.codePointAt(0) ?? 0)));
  const notInSans = [...staticPrintable].filter((ch) => !sansUnion.has(ch));
  if (notInSans.length > 0) {
    fail([
      `✗ charset.txt 里有 ${String(notInSans.length)} 个字符不在任何 sans 块里（分块没覆盖全量）：${notInSans.slice(0, 30).join('')}`,
      '  修法：pnpm fonts:split && pnpm fonts:subset（改了 collect-charset 之后忘了重跑 split）',
    ]);
  }
  console.log(`✓ 静态字符集：${String(files.length)} 个文本文件、${String(staticPrintable.size)} 个可渲染字符全部被 sans 块覆盖（charset.txt ${String(staticCovered.size)} 字符）`);

  // ── B. 分块完整性：每字恰属一块、并集覆盖 ─────────────────────────────────
  for (const famKey of ['sans', 'serif']) {
    const seen = new Map<string, string>();
    for (const [name, set] of chunkChars[famKey] ?? []) {
      for (const ch of set) {
        if (seen.has(ch)) {
          fail([`✗ ${famKey} 字符 ${JSON.stringify(ch)} 同时出现在块 ${seen.get(ch)} 与 ${name}（unicode-range 重叠会导致后一块永远不生效）。修法：fonts:split`]);
        }
        seen.set(ch, name);
      }
    }
  }
  // serif 并集 = charset-serif.txt
  const serifCharset = readFileSync(CHARSET_SERIF, 'utf8');
  if (!sameSet(serifUnion, setOf(serifCharset))) {
    fail([
      `✗ charset-serif.txt 与 serif 块并集不一致（文件 ${String([...serifCharset].length)} 字 / 并集 ${String(serifUnion.size)} 字）。`,
      '  修法：pnpm fonts:split（charset-serif.txt 由 split-fonts 生成）',
    ]);
  }
  // 全部非汉字（标点/拉丁/符号兜底）都必须在 serif 里
  const nonHan = [...staticPrintable].filter((ch) => !isHan(ch));
  const serifMissingNonHan = nonHan.filter((ch) => !serifUnion.has(ch));
  if (serifMissingNonHan.length > 0) {
    fail([`✗ 有 ${String(serifMissingNonHan.length)} 个非汉字/符号不在 serif 块里（serif 句子里的标点会回退）：${serifMissingNonHan.slice(0, 30).join('')}`, '  修法：pnpm fonts:split && pnpm fonts:subset']);
  }
  console.log(`✓ 分块完整性：sans ${String(manifest.families.sans?.chunks.length)} 块覆盖 ${String(sansUnion.size)} 字；serif ${String(manifest.families.serif?.chunks.length)} 块覆盖 ${String(serifUnion.size)} 字（每字恰属一块；非汉字 ${String(nonHan.length)} 个全在 serif）`);

  // ── C/D. fonts.css ↔ 清单 ↔ 块字符集；fallback 指标 ────────────────────────
  const faces = parseCssFaces(readFileSync(CSS, 'utf8'));
  const problems: string[] = [];
  const allowedFamilies = new Set<string>();
  for (const [famKey, fam] of Object.entries(manifest.families)) {
    allowedFamilies.add(fam.cssFamily);
    allowedFamilies.add(fam.fallbackFamily);
    // fallback 面
    const fb = faces.filter((f) => f.family === fam.fallbackFamily);
    const fbFace = fb[0];
    if (fb.length !== 1 || fbFace === undefined) {
      problems.push(`${famKey}: ${fam.fallbackFamily} 的 @font-face 应有 1 条，实际 ${String(fb.length)} 条`);
    } else {
      const d = fbFace.decls;
      // fallback src 可以是字符串（`Arial`）或数组（mono 用本地等宽字体链：Consolas/Menlo/…）。
      const fallbackSrc = Array.isArray(fam.fallback.src)
        ? fam.fallback.src.map((name) => `local("${name}")`).join(', ')
        : `local("${fam.fallback.src}")`;
      const expect: Record<string, string> = {
        src: fallbackSrc,
        'ascent-override': fam.fallback.ascentOverride,
        'descent-override': fam.fallback.descentOverride,
        'line-gap-override': fam.fallback.lineGapOverride,
        'size-adjust': fam.fallback.sizeAdjust,
      };
      for (const [k, v] of Object.entries(expect)) {
        if ((d[k] ?? '').replace(/\s+/g, '') !== v.replace(/\s+/g, '')) {
          problems.push(`${famKey}: fallback ${k} 应为 ${v}，实际 ${d[k] ?? '（缺失）'}（CLS 关键，勿改）`);
        }
      }
    }
    // 块面
    const chunkFaces = faces.filter((f) => f.family === fam.cssFamily);
    if (fam.staticFile !== undefined) {
      // mono：静态单文件，应当恰好一条 @font-face、无 unicode-range、指向 app/fonts 下的文件。
      if (chunkFaces.length !== 1) {
        problems.push(`${famKey}: ${fam.cssFamily} 应有 1 条 @font-face，实际 ${String(chunkFaces.length)} 条`);
        continue;
      }
      const face = chunkFaces[0];
      const d = face?.decls ?? {};
      const want = `url("./${fam.staticFile}")`;
      if (!(d.src ?? '').replace(/\s+/g, '').startsWith(want.replace(/\s+/g, ''))) problems.push(`${famKey}: src 应为 ${want}`);
      if ((d['font-display'] ?? '') !== 'swap') problems.push(`${famKey}: font-display 应为 swap`);
      if ((d['font-weight'] ?? '').replace(/\s+/g, ' ') !== fam.weight) problems.push(`${famKey}: font-weight 应为 ${fam.weight}`);
      if (d['unicode-range'] !== undefined) problems.push(`${famKey}: 静态单文件不应有 unicode-range`);
      if (!existsSync(join(FONT_DIR, fam.staticFile))) problems.push(`${famKey}: 缺少 ${fam.staticFile}`);
      continue;
    }
    if (chunkFaces.length !== fam.chunks.length) {
      problems.push(`${famKey}: ${fam.cssFamily} 的 @font-face 有 ${String(chunkFaces.length)} 条，清单有 ${String(fam.chunks.length)} 块`);
    }
    for (const chunk of fam.chunks) {
      const wantSrc = `url("./${chunk.font}")`;
      const matches = chunkFaces.filter((f) => (f.decls.src ?? '').replace(/\s+/g, '').startsWith(wantSrc.replace(/\s+/g, '')));
      const face = matches[0];
      if (matches.length !== 1 || face === undefined) {
        problems.push(`${famKey}/${chunk.name}: fonts.css 里找不到唯一的 ${wantSrc}（实际 ${String(matches.length)} 条）`);
        continue;
      }
      const d = face.decls;
      if ((d['font-display'] ?? '') !== 'swap') problems.push(`${famKey}/${chunk.name}: font-display 应为 swap`);
      if ((d['font-weight'] ?? '').replace(/\s+/g, ' ') !== fam.weight) problems.push(`${famKey}/${chunk.name}: font-weight 应为 ${fam.weight}，实际 ${d['font-weight'] ?? '（缺失）'}`);
      const range = d['unicode-range'] === undefined ? null : parseUnicodeRange(d['unicode-range']);
      const chunkSet = chunkChars[famKey]?.get(chunk.name) ?? new Set<string>();
      const expectCodes = new Set([...chunkSet].map((ch) => ch.codePointAt(0) ?? 0));
      if (range === null || !sameSet(new Set([...range].map((c) => String.fromCodePoint(c))), chunkSet)) {
        problems.push(`${famKey}/${chunk.name}: unicode-range 与 ${chunk.charset} 不一致（${String(range?.size ?? 0)} vs ${String(expectCodes.size)} 码点）`);
      }
    }
  }
  const stray = faces.filter((f) => f.family !== undefined && !allowedFamilies.has(f.family));
  if (stray.length > 0) problems.push(`fonts.css 有未在清单里的 font-family：${[...new Set(stray.map((f) => f.family))].join(', ')}（旧 next/font 残留？）`);
  if (problems.length > 0) {
    fail(['✗ fonts.css / 清单 / 块字符集不一致：', ...problems.map((p) => `    ${p}`), '  修法：pnpm fonts:split && pnpm fonts:subset']);
  }
  console.log(`✓ fonts.css ↔ 清单 ↔ 字符集 ↔ woff2 一致：${String(faces.length)} 条 @font-face；fallback size-adjust ${manifest.families.sans?.fallback.sizeAdjust} / ${manifest.families.serif?.fallback.sizeAdjust} / ${manifest.families.mono?.fallback.sizeAdjust}（Arial）`);

  // ── E. MDX 标题守卫（serif）───────────────────────────────────────────────
  const headings = await mdxHeadingChars();
  const serifRest = new Set<string>();
  for (const [name, set] of chunkChars.serif ?? []) if (chunkKind.serif?.get(name) === 'rest') for (const ch of set) serifRest.add(ch);
  const headingMissing: [string, string][] = [];
  for (const [ch, where] of headings) {
    if (!serifUnion.has(ch) || serifRest.has(ch)) headingMissing.push([ch, where]);
  }
  if (headingMissing.length > 0) {
    fail([
      `✗ 有 ${String(headingMissing.length)} 个 MDX 标题字符不在 serif 的运行块/heading 块里（会回退成系统 serif，或掉进 rest）：`,
      ...headingMissing.slice(0, 20).map(([ch, where]) => `    ${JSON.stringify(ch)}  ${where}`),
      '  修法：pnpm fonts:serif && pnpm fonts:split && pnpm fonts:subset',
    ]);
  }
  console.log(`✓ MDX 标题：${String(headings.size)} 个标题字符都在 serif 的可用块里（不在 rest/heading 之外的兜底）`);

  // ── F. 运行时数据：零触发安全网 + triggerRoutes 一致 ───────────────────────
  // 与 split-fonts.mjs 的 pages 构造保持一致：sans 页字符 = sans ∪ dialogChars ∪ mono
  // （font-mono 元素里的汉字会落到 CSITP Sans；split 已并入，重算也必须并入，否则 triggerRoutes 误报）。
  const sansCharsOf = (p: { sans?: string; dialogChars?: string; mono?: string }): Set<string> =>
    setOf(`${p.sans ?? ''}${p.dialogChars ?? ''}${p.mono ?? ''}`);
  const runtimeSans = new Set<string>();
  const runtimeSerif = new Set<string>();
  for (const p of pages) {
    for (const ch of sansCharsOf(p)) if (!isIgnorable(ch.codePointAt(0) ?? 0)) runtimeSans.add(ch);
    for (const ch of p.serif ?? '') if (!isIgnorable(ch.codePointAt(0) ?? 0)) runtimeSerif.add(ch);
  }
  const specialKinds = new Set(['admin', 'rest', 'heading']);
  const runtimeProblems: string[] = [];
  for (const [famKey, runtime, label] of [
    ['sans', runtimeSans, 'sans'],
    ['serif', runtimeSerif, 'serif'],
  ] as const) {
    const union = famKey === 'sans' ? sansUnion : serifUnion;
    for (const ch of runtime) {
      if (!union.has(ch)) {
        runtimeProblems.push(`运行时 ${label} 字符 ${JSON.stringify(ch)} 不在任何 ${famKey} 块里`);
        continue;
      }
      for (const [name, set] of chunkChars[famKey] ?? []) {
        // admin 块是「未观测到的 admin 专属字」安全网：admin 路由的隐藏文案（placeholder/条件态）
        // 可能渲染到它，所以只禁止 rest/heading 被运行时字符触发；admin 块允许由 admin 路由触发。
        const kind = chunkKind[famKey]?.get(name) ?? '?';
        if (kind !== 'admin' && specialKinds.has(kind) && set.has(ch)) {
          runtimeProblems.push(`运行时 ${label} 字符 ${JSON.stringify(ch)} 落在 ${famKey}/${name}（${kind}，实测路由本不该触发）`);
        }
      }
    }
  }
  // triggerRoutes 重新模拟
  for (const [famKey, fam] of Object.entries(manifest.families)) {
    for (const chunk of fam.chunks) {
      const chars = chunkChars[famKey]?.get(chunk.name) ?? new Set<string>();
      const actual = new Set<string>();
      for (const p of pages) {
        const pageChars = famKey === 'sans' ? sansCharsOf(p) : setOf(p.serif ?? '');
        for (const ch of chars) if (pageChars.has(ch)) { actual.add(p.route); break; }
      }
      const expect = new Set(chunk.triggerRoutes);
      if (!sameSet(actual, expect)) {
        runtimeProblems.push(`${famKey}/${chunk.name}: 清单 triggerRoutes 与 route-charset 重算不一致（实际 ${sorted(actual).join(',') || '∅'}；清单 ${sorted(expect).join(',') || '∅'}）`);
      }
    }
  }
  if (runtimeProblems.length > 0) {
    fail([
      `✗ 运行时分块一致性失败（${String(runtimeProblems.length)} 项）：`,
      ...runtimeProblems.slice(0, 20).map((p) => `    ${p}`),
      '  修法：pnpm fonts:split（改了 route-charset / 内容后忘跑 split）；若是新字，先 fonts:charset / fonts:serif。',
    ]);
  }
  console.log(
    `✓ 运行时一致性：${String(pages.length)} 条路由×语言（含 admin）；sans ${String(runtimeSans.size)} / serif ${String(runtimeSerif.size)} 字全在已用块；rest/heading 零触发；admin 块只兜未观测的 admin 专属字`,
  );

  // ── G. globals.css 字体栈 ──────────────────────────────────────────────────
  const globals = readFileSync(GLOBALS, 'utf8');
  const gProblems: string[] = [];
  if (!/@import\s+["']\.\/fonts\/fonts\.css["']/.test(globals)) gProblems.push('globals.css 缺少 @import "./fonts/fonts.css";');
  if (!/--font-sans:\s*"CSITP Sans",\s*"CSITP Sans Fallback"/.test(globals)) gProblems.push('@theme --font-sans 未按 "CSITP Sans", "CSITP Sans Fallback", … 声明');
  if (!/--font-serif:\s*"CSITP Serif",\s*"CSITP Serif Fallback"/.test(globals)) gProblems.push('@theme --font-serif 未按 "CSITP Serif", "CSITP Serif Fallback", … 声明');
  if (!/--font-mono:\s*"CSITP Mono",\s*"CSITP Mono Fallback",\s*"CSITP Sans"/.test(globals)) {
    gProblems.push('@theme --font-mono 未按 "CSITP Mono", "CSITP Mono Fallback", "CSITP Sans", … 声明（mono 里的汉字要落到正文 Noto Sans）');
  }
  if (gProblems.length > 0) fail(['✗ globals.css 字体声明不一致：', ...gProblems.map((p) => `    ${p}`), '  修法：恢复 globals.css 里的字体段（@import 与 @theme 三行）。']);
  console.log('✓ globals.css：@import fonts.css；--font-sans/serif/mono 引用 CSITP 字体 + Fallback；mono 栈里 CSITP Sans 接住汉字');

  console.log('\n全部字体守卫通过。');
}

await main();
