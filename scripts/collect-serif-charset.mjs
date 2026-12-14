/**
 * 收集「serif 实际会渲染的字符集」→ `app/fonts/charset-serif.txt`。
 *
 * 为什么要单独一份：站点用两套 CJK 字体——sans 渲染正文、serif 只渲染标题与引文。
 * 全量字符集有 1368 个字符，serif 实际只用到其中约 500 个 CJK 字（标题+引文），
 * 给 serif 全量字符集等于白带一半用不到的字形：实测 447 KB → 259 KB（-42%），
 * 每个页面都能省下这 188 KB。
 *
 * 为什么必须运行时扫：哪些字进 serif 是排版决定的，静态源码扫不出来
 * （标题文本来自 content/*.json 与页面内文案）。所以这个脚本在真实浏览器里
 * 遍历全部路由 × 中英 × 交互态（展开 details、点开 dialog、切换筛选），
 * 取「computed font-family 含 Noto Serif」的文本节点。
 *
 * 用法（需要站点在 3000 端口运行 + Edge 调试端口）：
 *   msedge --headless=new --remote-debugging-port=9222 --disable-extensions about:blank
 *   node scripts/collect-serif-charset.mjs
 *   $env:PYTHON_BIN="..."; node --import ./scripts/ts-resolve.mjs scripts/subset-fonts.ts
 *
 * 环境变量：CDP_PORT（默认 9222）、SITE_URL（默认 http://127.0.0.1:3000）。
 *
 * ⚠️ 新增「标题/引文」类中文文案后要重跑（正文新增不用）。
 * 漏跑不会报错，只会让那些字回退到系统 serif（SimSun/Songti）——字形不一致，不易察觉。
 */
import { writeFileSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const PORT = process.env.CDP_PORT ?? '9222';
const SITE = process.env.SITE_URL ?? 'http://127.0.0.1:3000';
const OUT = join(process.cwd(), 'app', 'fonts', 'charset-serif.txt');
const FULL = join(process.cwd(), 'app', 'fonts', 'charset.txt');

const ROUTES = [
  '/',
  '/research',
  '/research/a-line',
  '/research/b-line',
  '/reversals',
  '/figures',
  '/artifacts',
  '/verify',
  '/pulse',
  '/compliance',
  '/milestones',
  '/team',
  '/news',
  '/guestbook',
  '/login',
  '/nonexistent-page',
  '/admin',
  '/admin/content',
  '/admin/feedback',
  '/admin/analytics',
];

const COLLECT = `(() => {
  let out = '';
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement;
    if (!el) continue;
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE') continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const fam = cs.fontFamily || '';
    if (fam.includes('Noto Serif') || fam.includes('ui-serif')) out += walker.currentNode.nodeValue || '';
  }
  return out;
})()`;

const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = targets.find((t) => t.type === 'page');
if (page === undefined) {
  throw new Error(`CDP 端口 ${PORT} 上没有 page target。先启动 Edge。`);
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0;
const pending = new Map();
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg.result ?? msg.error);
    pending.delete(msg.id);
  }
});
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const id = ++seq;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
const evaluate = async (expression) =>
  (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const serif = new Set();
const add = (text) => {
  for (const ch of text) serif.add(ch);
};

for (const lang of ['zh', 'en']) {
  await send('Network.setCookie', { name: 'csitp-lang', value: lang, domain: '127.0.0.1', path: '/' });
  for (const route of ROUTES) {
    await send('Page.navigate', { url: `${SITE}${route}?serif=${Date.now()}` });
    await wait(1800);
    add(await evaluate(COLLECT));
    await evaluate('window.scrollTo(0, document.body.scrollHeight)');
    await wait(800);
    add(await evaluate(COLLECT));
    await evaluate('window.scrollTo(0, 0)');
    // 展开所有 details
    await evaluate("document.querySelectorAll('details').forEach((d) => { d.open = true; })");
    await wait(400);
    add(await evaluate(COLLECT));
    // 点击所有「展开」类按钮
    await evaluate("document.querySelectorAll('[aria-expanded=\"false\"]').forEach((b) => b.click())");
    await wait(600);
    add(await evaluate(COLLECT));
    // 点所有筛选按钮（切换内容）
    await evaluate("document.querySelectorAll('[aria-pressed=\"false\"]').forEach((b) => b.click())");
    await wait(600);
    add(await evaluate(COLLECT));
    // 打开第一个图放大弹窗
    await evaluate("(() => { const b = document.querySelector('figure button[aria-label]'); if (b) b.click(); })()");
    await wait(600);
    add(await evaluate(COLLECT));
    await evaluate("(() => { const b = document.querySelector('[role=\"dialog\"] button'); if (b) b.click(); })()");
    await wait(250);
  }
}

// 重置语言 cookie
await send('Network.setCookie', { name: 'csitp-lang', value: 'zh', domain: '127.0.0.1', path: '/' });
ws.close();

// 合并：全部非 CJK 字符（标点/拉丁/数字，兜底用）+ serif CJK
const full = readFileSync(FULL, 'utf8');
const cjk = /[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/;
const nonCjk = [...full].filter((ch) => !cjk.test(ch));
// 与已有文件取并集：一次抓取可能因站点在重建/某个交互态没打开而漏字，
// 并集保证「之前确认是 serif 的字」不会被这次抓取丢掉（多带几个字形无害）。
let previous = [];
try {
  previous = [...readFileSync(OUT, 'utf8')].filter((ch) => cjk.test(ch));
} catch {
  // 首次运行没有旧文件
}
const serifCjk = [...new Set([...previous, ...[...serif].filter((ch) => cjk.test(ch))])];
const missing = serifCjk.filter((ch) => !full.includes(ch));
if (missing.length > 0) {
  // 运行时出现了字符集里没有的字：说明 charset.txt 过期了，先重跑 collect-charset。
  console.error(`✗ 有 ${missing.length} 个 serif 字符不在 charset.txt 里：${missing.slice(0, 30).join('')}`);
  console.error('  先跑 scripts/collect-charset.ts 再跑本脚本。');
  process.exit(1);
}
const merged = [...new Set([...nonCjk, ...serifCjk])].sort().join('');
writeFileSync(OUT, merged, 'utf8');
console.log(`✓ serif 字符集：${merged.length} 个字符（非 CJK ${nonCjk.length} + serif CJK ${serifCjk.length}）；全量 ${full.length}`);
console.log(`  已写入 ${OUT}`);
console.log('  下一步：node --import ./scripts/ts-resolve.mjs scripts/subset-fonts.ts');
