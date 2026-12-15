/**
 * 收集站点实际用到的字符集 → `app/fonts/charset.txt`
 *
 * 为什么需要它：中文字体子集化必须知道"这个站点到底会出现哪些字"。
 * 字符来源三处，缺一不可：
 *   1. `content/**`   —— 结构化内容（JSON/MDX，中英双语）
 *   2. `messages/**`  —— UI 文案
 *   3. `app/` `components/` `lib/` 的 .ts/.tsx —— 组件里硬编码的中文
 * 另外还要补一层"兜底字符集"：ASCII、中文标点、箭头/数学符号、希腊字母。
 * 这些字符不一定出现在当前文案里，但随时可能被写进新文案（例如 → × ≥ ±），
 * 不预置就会回退到系统字体，字形立刻不一致。
 *
 * 用法：
 *   node --import ./scripts/ts-resolve.mjs scripts/collect-charset.ts
 */
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, basename, relative } from 'node:path';
import { stripComments } from './strip-comments';

const ROOT = process.cwd();
const OUT_DIR = join(ROOT, 'app', 'fonts');
const OUT_FILE = join(OUT_DIR, 'charset.txt');

/** 兜底字符集：即使当前文案没用到，也要保证字体里有。 */
const FALLBACK =
  // ASCII 可打印区
  Array.from({ length: 0x7f - 0x20 }, (_, i) => String.fromCodePoint(0x20 + i)).join('') +
  // 中文标点与全角符号
  '　、。〃々〈〉《》「」『』【】〔〕〖〗〘〙〚〛〜〝〞〟〰〾〿–—‘’‛“”„‟…‧﹏﹑﹔·' +
  // 数学 / 比较 / 货币 / 度量
  '！＂＃＄％＆＇（）＊＋，－．／：；＜＝＞？＠［＼］＾＿｀｛｜｝～×÷±≤≥≠≈≡∞∝∑∏√∫∂∇°′″‰‱№℃％' +
  // 箭头
  '←↑→↓↔↕⇄⇅⇒⇔↩↪↺↻↖↗↘↙⟵⟶⟹' +
  // 几何与勾选
  '■□▲△▼▽◆◇○●◎★☆✓✔✗✘⚠⚑☑☐▪▫▸▹▶◀' +
  // 圈码 / 罗马数字
  '①②③④⑤⑥⑦⑧⑨⑩⑪⑫ⅠⅡⅢⅣⅤⅥⅦⅧⅨⅩ' +
  // 希腊字母
  'αβγδεζηθικλμνξοπρστυφχψωΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ';

const TEXT_EXT = new Set(['.json', '.mdx', '.md', '.ts', '.tsx']);

async function walk(dir: string, out: string[], skip: Set<string>): Promise<void> {
  if (!existsSync(dir)) {
    return;
  }
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (skip.has(entry.name)) {
      continue;
    }
    const full = join(dir, entry.name);
    // app/fonts 下是字体管线自己的产物（charset/route-charset/font-chunks/fonts.css）：
    // 它们是「字符集数据」而不是站点文案，不能反过来被当成源字符扫进 charset.txt。
    if (relative(ROOT, full).replace(/\\/g, '/') === 'app/fonts') {
      continue;
    }
    if (entry.isDirectory()) {
      await walk(full, out, skip);
    } else if (TEXT_EXT.has(extname(entry.name))) {
      out.push(full);
    }
  }
}

async function main(): Promise<void> {
  const files: string[] = [];
  const skip = new Set(['node_modules', '.next', 'public', '.git', 'data', 'db', '_review_20261214']);
  for (const sub of ['content', 'messages', 'app', 'components', 'lib']) {
    await walk(join(ROOT, sub), files, skip);
  }

  const chars = new Set<string>(FALLBACK);
  for (const file of files) {
    const raw = await readFile(file, 'utf8');
    // 代码文件先剥注释；内容文件（json/mdx/md）原样取字符。
    const ext = extname(file);
    const text = ext === '.ts' || ext === '.tsx' ? stripComments(basename(file), raw) : raw;
    for (const ch of text) {
      // 忽略控制字符与代理对残留
      const code = ch.codePointAt(0) ?? 0;
      if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) {
        continue;
      }
      chars.add(ch);
    }
  }

  const sorted = [...chars].sort((a, b) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0));
  const cjk = sorted.filter((c) => {
    const code = c.codePointAt(0) ?? 0;
    return code >= 0x4e00 && code <= 0x9fff;
  });

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(OUT_FILE, sorted.join(''), 'utf8');

  console.log(`扫描文件：${String(files.length)} 个`);
  console.log(`唯一字符：${String(sorted.length)}（CJK ${String(cjk.length)}）`);
  console.log(`已写入：${OUT_FILE}`);
  console.log('\n下一步： node --import ./scripts/ts-resolve.mjs scripts/subset-fonts.ts');
}

await main();
