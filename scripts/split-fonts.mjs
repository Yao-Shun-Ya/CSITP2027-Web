/**
 * 字体分块规划：按「运行时每个路由实际用到的字符」把 sans / serif 切成若干 unicode-range 块，
 * 生成每块字符集、`app/fonts/fonts.css`、`app/fonts/font-chunks.json`。
 *
 * 为什么分块：整份 sans 子集 344 KB + serif 268 KB 在**每个**页面都全量加载；
 * 而实测首页 sans 只用 ~635 字、serif 只用 ~267 字，其余路由各有各的字符。
 * 按「每字只归一个块」切分后，浏览器只拉 DOM 里真正出现的字符所属的块。
 *
 * 输入：
 *   app/fonts/charset.txt        静态全量字符集（collect-charset.ts）
 *   app/fonts/route-charset.json 运行时每路由×语言实际渲染的字符（collect-serif-charset.mjs）
 * 输出：
 *   app/fonts/chunks/<family>-<name>.txt   每块字符集（按码点排序）
 *   app/fonts/fonts.css                     fallback @font-face + 每块 @font-face（含 unicode-range）
 *   app/fonts/font-chunks.json              供 subset-fonts.ts / check-fonts.ts 使用的清单
 *   app/fonts/charset-serif.txt             serif 各块并集（守卫/文档用）
 *
 * ── 分块规则（确定性，不做黑箱优化）────────────────────────────────────────
 *   1. 每个字符（按家族分别）**恰好属于一个块**。浏览器会为 DOM 中出现的每个字符
 *      拉取它所属的块，所以只要并集覆盖字符集，分块本身不会造成回退。
 *   2. `latin`    = 全部 ASCII 可打印字符（所有页面都会触发；英文页只靠它 + symbols）。
 *      `symbols`  = 运行时 serif/sans 用到的非 ASCII、非汉字字符（中文标点、箭头、希腊字母…）。
 *   3. 汉字按「首页优先」切：
 *        `en`     = 英文页用到的汉字 ∩ 首页（多为首页夹带的少量中文，如「六模型…」）；英文页只触发 latin/symbols/en；
 *        `en-extra` = 英文页用到、首页不用的汉字（团队姓名等）；首页不触发；
 *        `core`   = 首页用到的、且其它路由也用的汉字 → 首页与其它页共享的词汇；
 *        `home`   = 仅首页用到的汉字；
 *        `<组>`   = 仅该路由组用到的汉字（research / media / news / 各单页…）；
 *        `shared` = 不在首页、且跨 ≥2 个非首页组用到的汉字。
 *      这样**首页触发的块只含首页自己的字符**（latin+symbols+en+core+home），
 *      不会被其它路由的字符拖累；非首页页按需触发 core/symbols/latin + 自己的组块 + shared。
 *   4. 运行时没观测到的字符（alt 文本、forbidden 短语、admin 文案、兜底符号等）：
 *        sans：admin 源文件专属 → `admin`；其它 → `rest`；
 *        serif：MDX 标题字符 / 仅出现在非内容源（messages、admin、组件、lib）的汉字 → `heading`；
 *               其余非 ASCII 非汉字 → `rest`；纯内容里未在 serif 出现的汉字不进 serif
 *               （与旧边界一致：serif 只覆盖运行时 serif + MDX 标题 + 非内容 UI 文案）。
 *      这些块在实测路由上**零触发**（守卫会检查）；若某天隐藏状态真渲染了它们，
 *      浏览器会按需拉取，不会回退到系统字体。
 *   5. `charset-serif.txt` = serif 所有块并集（守卫与文档用）。
 *   6. OpenType 特性只保留 ccmp/liga/locl/kern/mark + halt/palt（见下）；全量 `*` 的
 *      GSUB/GPOS 表会让拉丁块大 3 倍，而 halt/palt 是 Chromium 做 CJK 标点 trim 用的，必须留。
 *
 * ── fallback 指标 ──────────────────────────────────────────────────────────
 *   `fonts.css` 里的 `CSITP Sans/Serif Fallback`（Arial + size-adjust）在旧 next/font 全量值的
 *   基础上按**拉丁**平均字宽校准（R5-4：sans 94.84% / serif 104.71%；ascent/descent 反向缩放
 *   保持行盒不变）；mono fallback 用本地等宽字体（Consolas 等）对齐数字/大写宽度。CLS 全靠这组指标。为什么不再用 next/font 生成：
 *   1) next/font/local 不支持 unicode-range，无法拆块；
 *   2) 它生成的 family 名是内部产物（旧构建里是 "sans"/"sans Fallback"），手动 @font-face
 *      复用内部命名会在 Next 升级后静默失效；
 *   3) mono 若继续用 next/font，其变量值尾部已经带了 `monospace`，无法把 "CSITP Sans"
 *      插到系统 monospace 之前——font-mono 元素里的汉字会继续回退 NSimSun/雅黑。
 *   所以三族统一手动 @font-face：固定 family 名 + 复制的 fallback 指标 + 与旧输出相同的
 *   CSS 栈顺序；实测 CLS 不退化（docs/FONTS.md 有数据）。
 *   `--font-mono` 栈：CSITP Mono → CSITP Mono Fallback(Consolas 等宽) → CSITP Sans → ui-monospace…，
 *   让 font-mono 里的汉字走正文 Noto Sans（该页本来就会加载对应 sans 块），箭头等符号仍由 Arial 接住。
 *
 * 用法：
 *   node --import ./scripts/ts-resolve.mjs scripts/split-fonts.mjs
 *   node --import ./scripts/ts-resolve.mjs scripts/split-fonts.mjs --report
 *     （--report：只按实际 woff2 字节与 route-charset 估算每页字体字节，不改文件）
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { stripComments } from './strip-comments.ts';

const ROOT = process.cwd();
const FONT_DIR = join(ROOT, 'app', 'fonts');
const CHUNK_DIR = join(FONT_DIR, 'chunks');
const CHARSET_FILE = join(FONT_DIR, 'charset.txt');
const ROUTE_FILE = join(FONT_DIR, 'route-charset.json');
const CSS_FILE = join(FONT_DIR, 'fonts.css');
const MANIFEST_FILE = join(FONT_DIR, 'font-chunks.json');
const SERIF_CHARSET_FILE = join(FONT_DIR, 'charset-serif.txt');
const MONO_FONT = join(FONT_DIR, 'jetbrains-mono-latin.woff2');

/** 只保留需要的 OpenType 特性：ccmp/liga/locl/kern/mark（浏览器默认开启）
 *  + halt/palt（Chromium 的 CJK 标点挤压/行尾 trim 会用到；去掉后句末「。」从半宽变回全宽，
 *  段落换行会变——实测 team 页一段因此多出一行；保留只多 ~0.2 KB/块）。
 *  其余 aalt/dlig/fwid/hwid/pwid/hist/ruby/vert/vrt2/vhal/vkrn/vpal 默认不启用、本站
 *  也没有任何 font-feature-settings 打开它们。保留全量 `*` 会让拉丁字形各自带上整张
 *  GSUB/GPOS 查找表：ASCII 95 字从 14 KB 涨到 45 KB（serif 66 KB），且不影响默认渲染。 */
const FEATURES = 'ccmp,liga,locl,kern,mark,halt,palt';

/** 与 globals.css 的 @theme 对应；family 名固定，避免依赖 next/font 的内部命名。 */
const FAMILIES = [
  {
    key: 'sans',
    cssFamily: 'CSITP Sans',
    fallbackFamily: 'CSITP Sans Fallback',
    weight: '100 900',
    source: 'C:\\Windows\\Fonts\\NotoSansSC-VF.ttf',
    // R5-4：fallback 不再用 Arial，改用**字形宽度谱**接近 Noto Sans SC 的本地无衬线：
    // 各字符类所需的 size-adjust（Noto/Arial）= lower 1.010 / upper 0.890 / digits 0.937 / space 0.792
    // → Arial 一个数怎么调都对不齐（英文正文换了字体就改折行，en /research CLS 0.086）。
    // Calibri 的所需值 = 1.084 / 1.089 / 1.028 / 0.973（高度一致）→ 取 s=1.06，各类误差 ≤4%。
    // ascent/descent override 反向缩放：effective = override × size-adjust 保持 1.0em / 0.2em——
    // 1.0 / 1.06 = 94.34%；0.2 / 1.06 = 18.87%（行盒与 CJK 回退都不变）。
    fallback: {
      src: ['Calibri', 'Segoe UI', 'Helvetica Neue', 'Arial'],
      ascentOverride: '87.95%',
      descentOverride: '17.59%',
      lineGapOverride: '0%',
      sizeAdjust: '113.7%',
      note: 'Calibri/Segoe UI/Helvetica Neue/Arial + size-adjust 113.7%（按浏览器实测宽度校准；CLS 关键）',
    },
    // 实测校准：han ~0.26–0.31、base ~2.1；仅用于选址/估算，最终字节以 subset-fonts 输出为准。
    model: { base: 2.1, ascii: 0.148, han: 0.27, other: 0.09 },
  },
  {
    key: 'serif',
    cssFamily: 'CSITP Serif',
    fallbackFamily: 'CSITP Serif Fallback',
    weight: '200 900',
    source: 'C:\\Windows\\Fonts\\NotoSerifSC-VF.ttf',
    // R5-4：fallback 换 Georgia（衬线，Win/macOS 都有）。所需 size-adjust（Noto/Georgia）=
    // lower 1.098 / upper 1.021 / digits 0.977 / space 1.074，比 Arial（1.119/1.027/0.963/0.932，且无衬线）
    // 一致得多；取 s=1.06。effective 保持 1.151em / 0.286em：1.151/1.06 = 108.58%；0.286/1.06 = 26.98%。
    fallback: {
      src: ['Georgia', 'Cambria', 'Times New Roman', 'Arial'],
      ascentOverride: '104.64%',
      descentOverride: '26.00%',
      lineGapOverride: '0%',
      sizeAdjust: '110%',
      note: 'Georgia/Cambria/Times New Roman/Arial + size-adjust 110%（按浏览器实测宽度校准；CLS 关键）',
    },
    model: { base: 2.1, ascii: 0.205, han: 0.35, other: 0.1 },
  },
];

/** mono 只有一份拉丁文件、不需要分块，也改手动 @font-face（原因见文件头「为什么 mono 也不走 next/font」）。 */
const MONO = {
  key: 'mono',
  cssFamily: 'CSITP Mono',
  fallbackFamily: 'CSITP Mono Fallback',
  weight: '100 800',
  file: 'jetbrains-mono-latin.woff2',
  // R5-4：mono fallback 用本地等宽字体，而不是 Arial。
  // 旧值 Arial + 131.49% 按「平均字符宽」对齐；Arial 的数字 0.556em / 大写 0.667em 比
  // JetBrains Mono 的统一 0.6em 宽 → 加载期 label-num 文案（品牌 CSITP2027、卷号 00–11、
  // 目录编号 06–08）先宽后窄，/research/a-line 的导航/目录/骑缝章一起位移（CLS 0.0130）。
  // Consolas 全字宽 0.5498em；size-adjust 109.13% 后 = 0.6em，逐字与 JetBrains 对齐。
  // ascent/descent 按 effective = override × size-adjust = 1.02em / 0.30em 反推。
  // 非 Windows：Menlo / DejaVu Sans Mono（0.602em）会比目标宽约 9.5%，只影响加载期一处
  // 轻微换行；Courier New 0.6em 正好。
  fallback: {
    src: ['Consolas', 'Menlo', 'DejaVu Sans Mono', 'Courier New'],
    ascentOverride: '93.47%',
    descentOverride: '27.49%',
    lineGapOverride: '0%',
    sizeAdjust: '109.13%',
    note: 'mono fallback = 本地等宽字体（Consolas/Menlo/DejaVu/Courier New），不是 Arial',
  },
};

const SKIP_DIRS = new Set(['node_modules', '.next', 'public', '.git', 'data', 'db', '_review_20261214']);
const SCAN_DIRS = ['content', 'messages', 'app', 'components', 'lib'];
const SCAN_EXT = new Set(['.json', '.mdx', '.md', '.ts', '.tsx']);

/** 非首页路由组；未列出的路由各自成组。news 详情页自动逐个成组。 */
const NON_HOME_GROUPS = [
  { name: 'research', routes: ['/research', '/research/a-line', '/research/b-line'] },
  { name: 'media', routes: ['/figures', '/artifacts'] },
  { name: 'news', routes: ['/news'] },
];

const isHan = (ch) => {
  const c = ch.codePointAt(0) ?? 0;
  return (c >= 0x4e00 && c <= 0x9fff) || (c >= 0x3400 && c <= 0x4dbf) || (c >= 0xf900 && c <= 0xfaff);
};
const isAscii = (ch) => {
  const c = ch.codePointAt(0) ?? 0;
  return c >= 0x20 && c <= 0x7e;
};
/** 会进入 unicode-range 的字符：跳过控制字符、零宽字符与 BOM。 */
const isChunkable = (ch) => {
  const c = ch.codePointAt(0) ?? 0;
  return c >= 0x20 && c !== 0x7f && !(c >= 0x200b && c <= 0x200f) && c !== 0xfeff && c !== 0x00a0;
};

const toKB = (kb) => `${kb.toFixed(1)} KB`;
const sortChars = (set) => [...set].sort((a, b) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0));
const routeKey = (route) => (route === '/' ? 'home' : route.replace(/^\//, '').replace(/[/_]+/g, '-').replace(/[^a-z0-9-]/gi, '').toLowerCase());

// ── 静态源扫描：字符 → 出现文件；MDX 标题字符 ──────────────────────────────
function scanSources() {
  const files = [];
  const walk = (dir, relDir) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (SKIP_DIRS.has(entry.name)) continue;
      const rel = relDir === '' ? entry.name : `${relDir}/${entry.name}`;
      // 字体产物（charset/route-charset/font-chunks/fonts.css…）不是文案，不能反过来进字符集。
      if (rel === 'app/fonts') continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full, rel);
      else if (SCAN_EXT.has(extname(entry.name))) files.push({ full, rel });
    }
  };
  for (const sub of SCAN_DIRS) walk(join(ROOT, sub), sub);

  const charFiles = new Map();
  const mdxHeadingChars = new Set();
  for (const { full, rel } of files) {
    const raw = readFileSync(full, 'utf8');
    const ext = extname(full);
    const text = ext === '.ts' || ext === '.tsx' ? stripComments(rel.split('/').pop() ?? rel, raw) : raw;
    for (const ch of text) {
      const code = ch.codePointAt(0) ?? 0;
      if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) continue;
      if (!isChunkable(ch)) continue;
      if (!charFiles.has(ch)) charFiles.set(ch, new Set());
      charFiles.get(ch).add(rel);
    }
    if (ext === '.mdx') {
      // `.prose-site` 的 h2/h3 用 serif 渲染：标题行里的字符全部是 serif 候选。
      for (const line of raw.split('\n')) {
        if (!/^#{1,6}\s/.test(line)) continue;
        for (const ch of line.replace(/^#{1,6}\s*/, '')) if (isChunkable(ch)) mdxHeadingChars.add(ch);
      }
    }
  }
  return { charFiles, mdxHeadingChars };
}

// ── unicode-range 序列化 ────────────────────────────────────────────────────
function unicodeRange(chars) {
  const codes = [...new Set([...chars].map((ch) => ch.codePointAt(0) ?? 0))].sort((a, b) => a - b);
  const hex = (n) => n.toString(16).toUpperCase().padStart(4, '0');
  const parts = [];
  let start = codes[0];
  let prev = codes[0];
  const flush = () => {
    if (start === undefined) return;
    parts.push(start === prev ? `U+${hex(start)}` : `U+${hex(start)}-${hex(prev)}`);
  };
  for (let i = 1; i < codes.length; i += 1) {
    if (codes[i] === prev + 1) {
      prev = codes[i];
    } else {
      flush();
      start = codes[i];
      prev = codes[i];
    }
  }
  flush();
  return parts.join(', ');
}

/**
 * 构造分块。返回 [{name, kind, chars, triggerRoutes, size}]。
 * @param {'sans'|'serif'} famKey
 * @param {{route:string, chars:Set<string>}[]} pages 该家族的页面字符集
 * @param {Set<string>} runtimeChars 运行时该家族出现过的全部字符
 * @param {Set<string>} staticChars 静态全量字符（含 ASCII）
 * @param {Map<string, Set<string>>} charFiles
 * @param {Set<string>} mdxHeadingChars
 */
function buildChunks(famKey, pages, runtimeChars, staticChars, charFiles, mdxHeadingChars) {
  const fam = FAMILIES.find((f) => f.key === famKey);
  // 非首页路由 → 组名：research / media / news（列表）/ news-<slug> / 各单页。
  const groupOf = (route) => {
    for (const g of NON_HOME_GROUPS) if (g.routes.includes(route)) return g.name;
    // `/admin` 的运行时组不能叫 `admin`：会和「未观测的 admin 专属字」兜底块 admin 重名，
    // 重名时 specials 的同名块被 put 覆盖、整块丢失（R5-1 复查时抓到：冒/势/圾/垃/捷/趋 消失）。
    if (route === '/admin') return 'admin-home';
    return routeKey(route);
  };

  // 每个字符被哪些路由用到（按页）；另记「被英文页用到」的字符。
  // 英文页只应触发 latin/symbols/en，不能因为首页文案里夹了十几个汉字就把 126 KB 的 core 整个拉下来。
  // admin 路由单列：它们与公开页共用的大量字不能进 `shared`（否则公开页每个都多拉几百 KB）；
  // 公开分组只按公开路由算，纯 admin 用的字进 admin 专属块。
  const isAdminRoute = (route) => route === '/admin' || route.startsWith('/admin/');
  const usage = new Map();
  const enChars = new Set();
  for (const p of pages) {
    for (const ch of p.chars) {
      if (!usage.has(ch)) usage.set(ch, new Set());
      usage.get(ch).add(p.route);
      if (p.lang === 'en' && !isAdminRoute(p.route)) enChars.add(ch);
    }
  }
  const routesOf = (ch) => usage.get(ch) ?? new Set();

  const put = new Map();
  const add = (name, ch) => {
    if (!put.has(name)) put.set(name, new Set());
    put.get(name).add(ch);
  };

  const all = new Set([...staticChars, ...runtimeChars]);

  // 1) ASCII 全量 → latin（所有页面都会触发；避免生僻 ASCII 落到 rest）。
  for (const ch of all) if (isAscii(ch)) add('latin', ch);

  // 2) 运行时非 ASCII 字符分类。
  for (const ch of runtimeChars) {
    // 英文页用到的汉字单独成 en 块（见上）；英文页只用 latin/symbols/en。
    if (isAscii(ch)) continue;
    if (!isHan(ch)) {
      add('symbols', ch);
      continue;
    }
    const allRoutes = routesOf(ch);
    const publicRoutes = new Set([...allRoutes].filter((route) => !isAdminRoute(route)));
    if (enChars.has(ch)) {
      // 英文页的汉字再分两种：首页也用的 → en（首页必须拉）；只在英文非首页出现的
      // （团队姓名等）→ en-extra（首页不拉，英文页用到才拉）。
      add(publicRoutes.has('/') ? 'en' : 'en-extra', ch);
      continue;
    }
    if (publicRoutes.size === 0) {
      // 只在 admin 路由出现的字：归 admin 专属块（admin-home / admin-content / … / admin-shared），
      // 公开页不触发。若塞进 shared 会把公开页拖大。
      const adminGroups = new Set([...allRoutes].map(groupOf));
      add(adminGroups.size === 1 ? [...adminGroups][0] : 'admin-shared', ch);
      continue;
    }
    if (publicRoutes.has('/')) {
      if (publicRoutes.size > 1) add('core', ch);
      else add('home', ch);
      continue;
    }
    const gs = new Set([...publicRoutes].map(groupOf));
    if (gs.size === 1) add([...gs][0], ch);
    else add('shared', ch);
  }

  // 3) 未观测字符。
  const unobserved = [...all].filter((ch) => !runtimeChars.has(ch) && !isAscii(ch));
  const specials = [];
  if (famKey === 'sans') {
    const admin = new Set();
    const rest = new Set();
    for (const ch of unobserved) {
      const files = [...(charFiles.get(ch) ?? [])];
      const adminOnly = files.length > 0 && files.every((f) => /^app\/\(admin\)\/|^components\/admin\/|^app\/actions\/admin\//.test(f));
      if (adminOnly) admin.add(ch);
      else rest.add(ch);
    }
    if (admin.size > 0) specials.push(['admin', 'admin', admin]);
    if (rest.size > 0) specials.push(['rest', 'rest', rest]);
  } else {
    const heading = new Set();
    const rest = new Set();
    for (const ch of unobserved) {
      if (mdxHeadingChars.has(ch)) {
        heading.add(ch);
        continue;
      }
      if (isHan(ch)) {
        const files = [...(charFiles.get(ch) ?? [])];
        // 仅出现在非内容源（messages/admin/组件/lib）的汉字：可能是未遍历到的 UI 标题；放进 heading 兜底，
        // 公开页当前不触发；纯内容里未在 serif 出现的汉字（alt/forbidden/论文正文）不进 serif，与旧边界一致。
        if (files.length > 0 && files.every((f) => !f.startsWith('content/'))) heading.add(ch);
        continue;
      }
      rest.add(ch);
    }
    if (heading.size > 0) specials.push(['heading', 'heading', heading]);
    if (rest.size > 0) specials.push(['rest', 'rest', rest]);
  }

  // 4) 命名、触发路由、估算大小。
  const order = ['latin', 'symbols', 'en', 'en-extra', 'core', 'home'];
  const names = [
    ...order.filter((n) => put.has(n)),
    ...[...put.keys()].filter((n) => !order.includes(n) && !['shared', 'admin', 'rest', 'heading'].includes(n)),
    ...['shared', 'admin', 'rest', 'heading'].filter((n) => put.has(n)),
    ...specials.map(([n]) => n),
  ];
  const triggersOf = (chars) => {
    const trig = new Set();
    for (const p of pages) for (const ch of p.chars) if (chars.has(ch)) { trig.add(p.route); break; }
    return trig;
  };
  const out = [];
  for (const name of names) {
    const chars = put.get(name) ?? specials.find(([n]) => n === name)?.[2];
    if (!chars || chars.size === 0) continue;
    const kind = name === 'en-extra' ? 'en' : ['latin', 'symbols', 'en', 'core', 'home', 'shared', 'admin', 'rest', 'heading'].includes(name) ? name : 'route';
    out.push({
      name,
      kind,
      chars,
      triggerRoutes: triggersOf(chars),
      size: (chars.size === 0 ? 0 : fam.model.base) + [...chars].reduce((s, ch) => s + (isAscii(ch) ? fam.model.ascii : isHan(ch) ? fam.model.han : fam.model.other), 0),
    });
  }
  return out;
}

/** 每页触发哪些块（用 route-charset 的字符集精确模拟 unicode-range 匹配）。 */
function simulate(allChunks, pages, famKey) {
  const rows = [];
  for (const p of pages) {
    const chars = famKey === 'sans' ? p.sans : p.serif;
    const hit = [];
    for (const c of allChunks[famKey]) {
      for (const ch of c.chars) if (chars.has(ch)) { hit.push(c.name); break; }
    }
    rows.push({ route: p.route, lang: p.lang, hit, mono: p.mono });
  }
  return rows;
}

function main() {
  const reportMode = process.argv.includes('--report');
  if (!existsSync(CHARSET_FILE)) throw new Error(`缺少 ${CHARSET_FILE}。先跑 scripts/collect-charset.ts。`);
  if (!existsSync(ROUTE_FILE)) throw new Error(`缺少 ${ROUTE_FILE}。先跑 scripts/collect-serif-charset.mjs（需要站点 + Edge CDP）。`);

  const staticChars = new Set([...readFileSync(CHARSET_FILE, 'utf8')].filter(isChunkable));
  const routeData = JSON.parse(readFileSync(ROUTE_FILE, 'utf8'));
  const pages = routeData.routes
    .filter((r) => !r.redirect)
    .map((r) => {
      // --font-mono 在 ui-monospace 之前插了 "CSITP Sans"：font-mono 元素里的汉字/全角标点
      // 会落到 sans 块（箭头等仍由 mono Fallback=Arial 接住），所以把 mono 字符并入 sans 的
      // 「可能渲染」集合：否则它们会被当成未观测字符丢进 rest，页面用到时白拉 40 KB。
      const sans = new Set([...(r.sans ?? ''), ...(r.dialogChars ?? ''), ...(r.mono ?? '')].filter(isChunkable));
      const serif = new Set([...(r.serif ?? '')].filter(isChunkable));
      return { route: r.route, lang: r.lang, sans, serif, mono: r.mono ?? '' };
    });
  const runtimeSans = new Set();
  const runtimeSerif = new Set();
  for (const p of pages) {
    for (const ch of p.sans) runtimeSans.add(ch);
    for (const ch of p.serif) runtimeSerif.add(ch);
  }
  const { charFiles, mdxHeadingChars } = scanSources();

  const familyChunks = {
    sans: buildChunks('sans', pages.map((p) => ({ route: p.route, lang: p.lang, chars: p.sans })), runtimeSans, staticChars, charFiles, mdxHeadingChars),
    serif: buildChunks('serif', pages.map((p) => ({ route: p.route, lang: p.lang, chars: p.serif })), runtimeSerif, staticChars, charFiles, mdxHeadingChars),
  };

  // 每页字体字节估算/实测
  const monoKb = existsSync(MONO_FONT) ? statSync(MONO_FONT).size / 1024 : 40.4;
  const sizeOf = (famKey, chunk) => {
    if (reportMode) {
      const file = join(CHUNK_DIR, `${famKey}-${chunk.name}.woff2`);
      if (existsSync(file)) return statSync(file).size / 1024;
    }
    return chunk.size;
  };
  const simSans = simulate(familyChunks, pages, 'sans');
  const simSerif = simulate(familyChunks, pages, 'serif');
  const rows = pages.map((p, i) => {
    let kb = 0;
    for (const n of simSans[i].hit) kb += sizeOf('sans', familyChunks.sans.find((c) => c.name === n));
    for (const n of simSerif[i].hit) kb += sizeOf('serif', familyChunks.serif.find((c) => c.name === n));
    const monoLoaded = [...(p.mono ?? '')].some((ch) => (ch.codePointAt(0) ?? 0) < 0x250);
    if (monoLoaded) kb += monoKb;
    return { lang: p.lang, route: p.route, kb, sans: simSans[i].hit, serif: simSerif[i].hit, mono: monoLoaded };
  });
  if (reportMode) {
    report(rows, familyChunks, '实测 woff2 字节（静态估算）');
    return;
  }

  // ── 写文件 ────────────────────────────────────────────────────────────────
  mkdirSync(CHUNK_DIR, { recursive: true });
  for (const f of readdirSync(CHUNK_DIR)) {
    if (f.endsWith('.txt') || f.endsWith('.woff2')) unlinkSync(join(CHUNK_DIR, f));
  }

  const manifest = { generatedAt: new Date().toISOString(), features: FEATURES, families: {} };
  let css = `/* 自动生成：node --import ./scripts/ts-resolve.mjs scripts/split-fonts.mjs — 不要手改。\n`;
  css += ` * fallback 指标（size-adjust 等）沿用旧 next/font 全量子集的计算结果；说明见 docs/FONTS.md。 */\n\n`;

  for (const fam of FAMILIES) {
    const chunks = familyChunks[fam.key];
    const famFallbackSrc = (Array.isArray(fam.fallback.src) ? fam.fallback.src : [fam.fallback.src])
      .map((name) => `local("${name}")`)
      .join(', ');
    css += `/* ${fam.key} fallback：${fam.fallback.note ?? 'Arial + size-adjust（CLS 关键，勿动）'} */\n`;
    css += `@font-face {\n  font-family: "${fam.fallbackFamily}";\n  src: ${famFallbackSrc};\n  ascent-override: ${fam.fallback.ascentOverride};\n  descent-override: ${fam.fallback.descentOverride};\n  line-gap-override: ${fam.fallback.lineGapOverride};\n  size-adjust: ${fam.fallback.sizeAdjust};\n}\n\n`;

    const chunkMeta = [];
    for (const chunk of chunks) {
      const fileName = `${fam.key}-${chunk.name}`;
      writeFileSync(join(CHUNK_DIR, `${fileName}.txt`), sortChars(chunk.chars).join(''), 'utf8');
      const range = unicodeRange(chunk.chars);
      const trig = ['route', 'core', 'home', 'shared', 'latin', 'symbols', 'en'].includes(chunk.kind)
        ? `触发：${[...chunk.triggerRoutes].map(routeKey).join(', ') || '—'}`
        : chunk.kind;
      css += `/* ${fam.key} / ${chunk.name}：${chunk.chars.size} 字，模型 ${toKB(chunk.size)}；${trig} */\n`;
      css += `@font-face {\n  font-family: "${fam.cssFamily}";\n  src: url("./chunks/${fileName}.woff2") format("woff2");\n  font-display: swap;\n  font-weight: ${fam.weight};\n  unicode-range: ${range};\n}\n\n`;
      chunkMeta.push({
        name: chunk.name,
        kind: chunk.kind,
        charset: `chunks/${fileName}.txt`,
        font: `chunks/${fileName}.woff2`,
        count: chunk.chars.size,
        triggerRoutes: [...chunk.triggerRoutes].sort(),
      });
    }
    if (fam.key === 'serif') {
      const union = new Set();
      for (const c of chunks) for (const ch of c.chars) union.add(ch);
      writeFileSync(SERIF_CHARSET_FILE, sortChars(union).join(''), 'utf8');
    }
    manifest.families[fam.key] = {
      cssFamily: fam.cssFamily,
      fallbackFamily: fam.fallbackFamily,
      weight: fam.weight,
      source: fam.source,
      fallback: fam.fallback,
      chunks: chunkMeta,
    };
  }

  // mono：静态单文件 + fallback（不参与分块/子集化）。
  // R5-4：fallback 用本地等宽字体（Consolas 等，数字/大写与 JetBrains 等宽），不再是 Arial。
  const monoFallbackSrc = (Array.isArray(MONO.fallback.src) ? MONO.fallback.src : [MONO.fallback.src])
    .map((name) => `local("${name}")`)
    .join(', ');
  css += `/* mono：JetBrains Mono 拉丁单文件；fallback = 本地等宽字体（Consolas/Menlo/DejaVu/Courier New）+ size-adjust（CLS 关键，勿改回 Arial） */\n`;
  css += `@font-face {\n  font-family: "${MONO.fallbackFamily}";\n  src: ${monoFallbackSrc};\n  ascent-override: ${MONO.fallback.ascentOverride};\n  descent-override: ${MONO.fallback.descentOverride};\n  line-gap-override: ${MONO.fallback.lineGapOverride};\n  size-adjust: ${MONO.fallback.sizeAdjust};\n}\n\n`;
  css += `@font-face {\n  font-family: "${MONO.cssFamily}";\n  src: url("./${MONO.file}") format("woff2");\n  font-display: swap;\n  font-weight: ${MONO.weight};\n}\n`;
  manifest.families.mono = {
    cssFamily: MONO.cssFamily,
    fallbackFamily: MONO.fallbackFamily,
    weight: MONO.weight,
    staticFile: MONO.file,
    source: '',
    fallback: MONO.fallback,
    chunks: [],
  };

  writeFileSync(CSS_FILE, css, 'utf8');
  writeFileSync(MANIFEST_FILE, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log('分块规划（模型估算；真实字节以 subset-fonts 后的 woff2 为准）：\n');
  for (const fam of FAMILIES) {
    const chunks = familyChunks[fam.key];
    const total = chunks.reduce((s, c) => s + c.size, 0);
    console.log(`== ${fam.key}：${chunks.length} 块，合计 ${toKB(total)}`);
    for (const c of chunks) {
      const trig = ['route', 'core', 'home', 'shared', 'latin', 'symbols', 'en'].includes(c.kind)
        ? `→ ${[...c.triggerRoutes].map(routeKey).join(', ')}`
        : c.kind;
      console.log(`   ${c.name.padEnd(40)} ${String(c.chars.size).padStart(4)} 字  ${toKB(c.size).padStart(8)}  ${trig}`);
    }
  }
  report(rows, familyChunks, '模型估算');
  console.log(`\n✓ 已写 ${relative(ROOT, CSS_FILE)}、${relative(ROOT, MANIFEST_FILE)}、${relative(ROOT, CHUNK_DIR)}/、${relative(ROOT, SERIF_CHARSET_FILE)}`);
  console.log('下一步：node --import ./scripts/ts-resolve.mjs scripts/subset-fonts.ts');
}

function report(rows, familyChunks, label) {
  console.log(`\n每页字体字节（${label}）：`);
  for (const r of rows) {
    console.log(`  ${r.lang} ${r.route.padEnd(38)} ${String(r.kb.toFixed(1)).padStart(7)} KB  sans[${r.sans.join(',')}] serif[${r.serif.join(',')}]${r.mono ? ' mono' : ''}`);
  }
  const home = rows.filter((r) => r.route === '/');
  const max = rows.reduce((a, b) => (b.kb > a.kb ? b : a));
  console.log(`  首页：zh ${home.find((r) => r.lang === 'zh')?.kb.toFixed(1)} KB / en ${home.find((r) => r.lang === 'en')?.kb.toFixed(1)} KB；最大页：${max.lang} ${max.route} ${max.kb.toFixed(1)} KB`);
}

main();
