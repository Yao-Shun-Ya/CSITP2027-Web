/**
 * 运行时字体扫描：逐路由 × 中英，在真实浏览器里采集
 *   1) 每个路由实际渲染的字符（按 computed font-family 分成 sans / serif / mono）；
 *   2) 每个路由实际下载的字体字节（CDP Network，禁用缓存 + 10 Mbps 限速，模拟 4G）；
 *   3) 首屏 CLS / LCP（layout-shift + LCP 观察器）；
 *   4) 抽样节点的平台字体（CSS.getPlatformFontsForNode）——用来发现系统字体回退。
 *
 * 输出：
 *   app/fonts/route-charset.json  分块与每页字节估算的数据源（--out 可覆盖）
 *   app/fonts/font-measure.json   字节 / CLS / 平台字体快照（--metrics 可覆盖）
 *
 * 为什么必须运行时扫：哪些字进 serif、哪些字只在某个路由出现，取决于排版与数据，
 * 静态扫源码只能得到并集（charset.txt），拿不到「哪一页用哪些字」。
 * 分块（scripts/split-fonts.mjs）用这里的 route-charset.json 决定每个字归哪一块；
 * serif 的字符集边界也由它决定（运行时 serif + MDX 标题 + 非内容 UI 文案）。
 *
 * 扫描范围：全部公开路由 × 中英；每个页面在导航后 0–2.4s 每 100ms 采一次（覆盖 SSR、
 * 水合与入场动画的瞬态文案），再在滚动、展开 details、逐个点开所有图放大弹窗、
 * 切换筛选/视图（aria-pressed）后各采一次并**取并集**
 * （切换视图会卸载另一视图的 DOM、动画会替换文案，只留最后一次会漏字——
 *  /figures 曾因此漏 180 字，首页 HeroLightbox 的宽窗说明曾让 rest/shared 块被白拉 109 KB）。
 * admin 路由需要登录（307 → /login），不在扫描内；admin 专用字符由 split-fonts
 * 按静态源归属放进 admin 块，公开页不触发。
 *
 * 用法（需要站点在运行 + Edge 调试端口；9222–9226 被占时用 9227）：
 *   msedge --headless=new --remote-debugging-port=9227 --disable-extensions about:blank
 *   $env:CDP_PORT="9227"; $env:SITE_URL="http://127.0.0.1:3000"
 *   node scripts/collect-serif-charset.mjs          # = pnpm fonts:serif
 *
 * 环境变量：CDP_PORT（默认 9222）、SITE_URL（默认 http://127.0.0.1:3000）、
 *          THROTTLE_MBPS（默认 10，0 表示不限速）。
 * 可选参数：--out=... --metrics=... --routes=/a,/b --langs=zh,en --wait=1800
 *
 * ⚠️ 新增/修改「标题/引文」类中文、或新增图注/弹窗内容后要重跑；
 * 正文改动只需 fonts:charset + fonts:split + fonts:subset（新字会进 rest，不会回退，只会多拉一点）。
 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const PORT = process.env.CDP_PORT ?? '9222';
const SITE = process.env.SITE_URL ?? 'http://127.0.0.1:3000';
const ROOT = process.cwd();
const args = new Map(
  process.argv.slice(2).map((a) => {
    const m = /^--([^=]+)=(.*)$/.exec(a);
    return m ? [m[1], m[2]] : [a.replace(/^--/, ''), 'true'];
  }),
);
const OUT = args.get('out') ?? join(ROOT, 'app', 'fonts', 'route-charset.json');
const METRICS = args.get('metrics') ?? join(ROOT, 'app', 'fonts', 'font-measure.json');
/** 额外等待毫秒（默认 0；正常不需要，采样已覆盖 0–2.4s + 字体稳定）。 */
const WAIT = Number(args.get('wait') ?? '0');
const THROTTLE_MBPS = Number(process.env.THROTTLE_MBPS ?? '10');

/**
 * 公开页面路由：与 sitemap 对齐，另加登录页。
 * admin 路由也在扫描内（R5-1）：脚本会用 .env.local 的 ADMIN_PASSWORD 登录一次再访问；
 * admin 标题用 serif（`快/新/建/待` 等 admin 专属字），不扫就会漏字回退 SimSun，
 * 而且 admin 的 sans 字会整包落进 rest、/admin 字体字节虚高。
 */
const STATIC_ROUTES = [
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
  '/admin',
  '/admin/content',
  '/admin/feedback',
  '/admin/analytics',
];
const routes = [...STATIC_ROUTES];
try {
  const newsDir = join(ROOT, 'content', 'news');
  const slugs = new Set();
  for (const file of readdirSync(newsDir)) {
    if (!file.endsWith('.mdx')) continue;
    slugs.add(file.replace(/\.en\.mdx$/, '').replace(/\.mdx$/, ''));
  }
  for (const slug of [...slugs].sort()) routes.push(`/news/${slug}`);
} catch {
  // 没有新闻目录时忽略
}
const ROUTES = (args.get('routes') ?? routes.join(',')).split(',').filter(Boolean);
const LANGS = (args.get('langs') ?? 'zh,en').split(',').filter(Boolean);

// ── CDP 连接 ────────────────────────────────────────────────────────────────
const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const page = targets.find((t) => t.type === 'page');
if (page === undefined) throw new Error(`CDP 端口 ${PORT} 上没有 page target。先启动 Edge。`);
const ws = new WebSocket(page.webSocketDebuggerUrl);
let seq = 0;
const pending = new Map();
/** 事件监听器：method → Set<fn(params)> */
const listeners = new Map();
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg.result ?? msg.error);
    pending.delete(msg.id);
  } else if (msg.method) {
    for (const fn of listeners.get(msg.method) ?? []) fn(msg.params);
  }
});
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const id = ++seq;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
const on = (method, fn) => {
  if (!listeners.has(method)) listeners.set(method, new Set());
  listeners.get(method).add(fn);
};
await new Promise((resolve) => ws.addEventListener('open', resolve, { once: true }));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

await send('Page.enable');
await send('Runtime.enable');
await send('Network.enable');
await send('DOM.enable');
await send('CSS.enable');
await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Network.clearBrowserCache');
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
if (THROTTLE_MBPS > 0) {
  await send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 40,
    downloadThroughput: (THROTTLE_MBPS * 1024 * 1024) / 8,
    uploadThroughput: (THROTTLE_MBPS * 0.5 * 1024 * 1024) / 8,
  });
}

const evaluate = async (expression) => {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  return res?.result?.value;
};

// 每个新文档注入 CLS / LCP 观察器
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => {
    window.__perf = { cls: 0, lcp: 0, shifts: [] };
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (!e.hadRecentInput) {
            window.__perf.cls += e.value;
            window.__perf.shifts.push({ value: +e.value.toFixed(5), t: Math.round(e.startTime), sources: (e.sources || []).map((s) => (s.node ? (s.node.tagName || '') + '.' + (s.node.className || '') : '')).slice(0, 3) });
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {}
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) window.__perf.lcp = Math.round(e.startTime);
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {}
  })();`,
});

// ── 网络统计 ────────────────────────────────────────────────────────────────
const reqInfo = new Map(); // requestId → { url, type, mimeType, bytes }
const finished = new Map(); // requestId → encodedDataLength
let tracking = false;
on('Network.responseReceived', (p) => {
  if (!tracking) return;
  const type = p.type ?? 'Other';
  reqInfo.set(p.requestId, {
    url: p.response?.url ?? '',
    type,
    mimeType: p.response?.mimeType ?? '',
    bytes: p.response?.encodedDataLength ?? 0,
  });
});
on('Network.loadingFinished', (p) => {
  if (!tracking) return;
  finished.set(p.requestId, p.encodedDataLength ?? 0);
});
function resetNetwork() {
  tracking = true;
  reqInfo.clear();
  finished.clear();
}
function networkSummary() {
  let total = 0;
  const byType = {};
  const fonts = {};
  for (const [id, info] of reqInfo) {
    const bytes = finished.get(id) ?? info.bytes;
    total += bytes;
    byType[info.type] = (byType[info.type] ?? 0) + bytes;
    if (info.type === 'Font' || /\.woff2(\?|$)/.test(info.url) || info.mimeType.startsWith('font/')) {
      fonts[info.url.replace(SITE, '')] = bytes;
    }
  }
  return {
    total,
    byType,
    fonts,
    fontBytes: Object.values(fonts).reduce((a, b) => a + b, 0),
    fontCount: Object.keys(fonts).length,
  };
}

// ── 字符采集 ────────────────────────────────────────────────────────────────
const COLLECT = `(() => {
  const out = { sans: new Set(), serif: new Set(), mono: new Set() };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const classify = (fam) => {
    if (!fam) return 'sans';
    if (/ui-monospace|JetBrains|CSITP Mono|"mono"/.test(fam)) return 'mono';
    // 先判 sans：sans 栈里的 sans-serif 也含 "serif" 子串，不能先按 serif 匹配。
    if (/ui-sans-serif|Noto Sans|CSITP Sans|"sans"/.test(fam)) return 'sans';
    if (/ui-serif|Noto Serif|CSITP Serif|"serif"/.test(fam)) return 'serif';
    return 'sans';
  };
  const visible = (el) => {
    try {
      if (typeof el.checkVisibility === 'function') {
        return el.checkVisibility({ checkVisibilityCSS: true, checkOpacity: false, checkVisibilityContent: true });
      }
      const cs = getComputedStyle(el);
      return cs.display !== 'none' && cs.visibility !== 'hidden';
    } catch { return true; }
  };
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement;
    if (!el) continue;
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEMPLATE') continue;
    if (!visible(el)) continue;
    const k = classify(getComputedStyle(el).fontFamily || '');
    const text = walker.currentNode.nodeValue || '';
    for (const ch of text) {
      const code = ch.codePointAt(0) || 0;
      if (code < 0x20 || code === 0x7f) continue;
      out[k].add(ch);
    }
  }
  return JSON.stringify({ sans: [...out.sans].join(''), serif: [...out.serif].join(''), mono: [...out.mono].join('') });
})()`;

// 用 Runtime 给采样元素打 data-ff 标记，再用 DOM.querySelector 拿 nodeId → CSS.getPlatformFontsForNode。
// 每次调用重新 DOM.getDocument：导航后旧 root 的 nodeId 会失效。
async function platformFonts() {
  const doc = await send('DOM.getDocument', { depth: 1 });
  const rootNodeId = doc.root.nodeId;
  const sels = 'h1,h2,h3,h4,h5,h6,p,blockquote,li,dt,dd,span,a,button,label,td,th,figcaption,strong,em,code,pre,input,textarea,select';
  const res = await send('Runtime.evaluate', {
    expression: `(() => {
      const sels = ${JSON.stringify(sels)};
      const nodes = [...document.querySelectorAll(sels)].filter((el) => {
        try { return typeof el.checkVisibility === 'function' ? el.checkVisibility({ checkVisibilityCSS: true, checkOpacity: false }) : true; } catch { return true; }
      });
      // 采样：全部标题/段落/引用 + 其余每 2 个取 1 个，上限 90（平台字体查询是逐节点 CDP 往返，太大拖慢扫描）
      const must = nodes.filter((el) => /^H[1-6]$|^P$|^BLOCKQUOTE$|^FIGCAPTION$|^DT$|^DD$/.test(el.tagName));
      const rest = nodes.filter((el) => !must.includes(el)).filter((_, i) => i % 2 === 0);
      const pick = [...must, ...rest].slice(0, 90);
      pick.forEach((el, i) => el.setAttribute('data-ff', String(i)));
      return pick.map((el, i) => ({ i, tag: el.tagName, fam: getComputedStyle(el).fontFamily || '', text: (el.textContent || '').trim().slice(0, 30) }));
    })()`,
    returnByValue: true,
  });
  const picked = res?.result?.value ?? [];
  const agg = {};
  const odd = [];
  for (const info of picked) {
    const q = await send('DOM.querySelector', { nodeId: rootNodeId, selector: `[data-ff="${info.i}"]` });
    if (!q?.nodeId) continue;
    const pf = await send('CSS.getPlatformFontsForNode', { nodeId: q.nodeId });
    const fams = pf?.fonts ?? [];
    for (const f of fams) {
      const name = f.familyName || '?';
      agg[name] = (agg[name] ?? 0) + (f.glyphCount ?? 0);
      const expected = /Noto (Sans|Serif) SC|JetBrains Mono|CSITP (Sans|Serif)|^(sans|serif|mono)$/i.test(name);
      if (!expected && (f.glyphCount ?? 0) > 0) {
        odd.push({ tag: info.tag, fam: info.fam.slice(0, 50), text: info.text, platform: name, glyphs: f.glyphCount });
      }
    }
  }
  await evaluate(`document.querySelectorAll('[data-ff]').forEach((el) => el.removeAttribute('data-ff'))`);
  return { agg, odd, sampled: picked.length };
}

// ── 主循环 ──────────────────────────────────────────────────────────────────
const routeData = [];
const measure = [];
let fontRequestsSeen = 0;

// admin 路由需要会话：读 .env.local 的 ADMIN_PASSWORD（不打印），在真实登录页登录一次。
// 只用于本地采集；没有配置口令时跳过 admin 路由并提示。
function readEnvLocal(key) {
  try {
    const text = readFileSync(join(ROOT, '.env.local'), 'utf8');
    for (const line of text.split(/\r?\n/)) {
      if (line.trim().startsWith('#') || !line.includes('=')) continue;
      const k = line.slice(0, line.indexOf('=')).trim();
      if (k === key) return line.slice(line.indexOf('=') + 1).trim();
    }
  } catch {
    // ignore
  }
  return '';
}

const hasAdminRoutes = ROUTES.some((r) => r === '/admin' || r.startsWith('/admin/'));
let sessionReady = false;
async function ensureLoggedIn() {
  if (sessionReady) return;
  const password = readEnvLocal('ADMIN_PASSWORD');
  if (!password) {
    console.warn('⚠ .env.local 没有 ADMIN_PASSWORD：admin 路由将 307 到 /login 并被跳过');
  } else {
    let loggedIn = false;
    for (let attempt = 0; attempt < 3 && !loggedIn; attempt += 1) {
      await send('Page.navigate', { url: `${SITE}/login` });
      // 等水合：登录表单是 client component，太早填值+click 会走原生 GET 提交、永远登不进去。
      for (let i = 0; i < 40; i += 1) {
        await wait(150);
        const ready = await evaluate(
          "!!document.querySelector('input[type=\"password\"]') && !!document.querySelector('button[type=\"submit\"]')",
        );
        if (ready) break;
      }
      await wait(1200);
      await evaluate(`(() => {
        const set = (el, v) => { const d = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value'); d.set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
        const input = document.querySelector('input[type="password"]');
        if (input) set(input, ${JSON.stringify(password)});
        document.querySelector('button[type="submit"]')?.click();
      })()`);
      for (let i = 0; i < 32; i += 1) {
        await wait(250);
        if ((await evaluate('location.pathname')).startsWith('/admin')) { loggedIn = true; break; }
      }
      if (!loggedIn) console.warn(`  ⚠ 第 ${attempt + 1} 次登录未成功（path=${await evaluate('location.pathname')}）`);
    }
    console.log(loggedIn ? '✓ admin 登录成功，admin 路由纳入采集' : '⚠ admin 登录未成功，admin 路由可能被跳过');
  }
  sessionReady = true;
}

// 注意：登录必须在 /login 被访问之后。ROUTES 里 /login 在 admin 之前，
// 所以这里惰性登录：第一次遇到 admin 路由时才登录 → /login 不会因已登录被 302 到 /admin 而跳过。
for (const lang of LANGS) {
  await send('Network.setCookie', { name: 'csitp-lang', value: lang, domain: '127.0.0.1', path: '/' });
  for (const route of ROUTES) {
    if (route === '/login') {
      // 已登录时 /login 会 302 到 /admin，采不到登录页；先清 cookie（含可能残留的会话），
      // 重设语言 cookie；之后遇到 admin 路由会重新惰性登录。
      await send('Network.clearBrowserCookies');
      await send('Network.setCookie', { name: 'csitp-lang', value: lang, domain: '127.0.0.1', path: '/' });
      sessionReady = false;
    }
    if (route === '/admin' || route.startsWith('/admin/')) await ensureLoggedIn();
    resetNetwork();
    const url = `${SITE}${route}${route.includes('?') ? '&' : '?'}ff=${Date.now()}`;
    // 交互会让一部分内容消失（例如 /figures 切到「数据」视图会卸载图注），
    // 入场动画/水合期还会短暂出现只显示几百毫秒的文案（例如首页 HeroLightbox 的
    // 「宽窗：只剩轮廓，细节被压平」在 develop 动画前 ~200ms 渲染，浏览器照样会为它
    // 拉对应 unicode-range 块）。所以必须从导航起高频采样 DOM 并取并集，不能只留最后一次。
    const acc = { sans: new Set(), serif: new Set(), mono: new Set() };
    const merge = async () => {
      // 防止导航尚未提交时把上一页的 DOM 采进当前页。
      if ((await evaluate('location.pathname')) !== route) return;
      let parsed;
      try { parsed = JSON.parse((await evaluate(COLLECT)) || '{}'); } catch { return; }
      for (const k of ['sans', 'serif', 'mono']) for (const ch of parsed[k] ?? '') acc[k].add(ch);
    };
    await send('Page.navigate', { url });
    // 0–2.4s：覆盖 SSR、水合与入场动画（HeroLightbox develop 900ms）。
    for (let i = 0; i < 24; i += 1) {
      await wait(100);
      await merge();
    }
    // 等字体稳定（最多再等 2.5s，直到没有新的 woff2 请求）
    let lastFontCount = -1;
    for (let i = 0; i < 10; i += 1) {
      const n = Object.values(networkSummary().fonts).length;
      if (n === lastFontCount) break;
      lastFontCount = n;
      await wait(250);
    }
    await wait(300);
    if (WAIT > 0) await wait(WAIT);

    const finalPath = await evaluate('location.pathname');
    const langAttr = await evaluate('document.documentElement.lang');
    const perf1 = await evaluate('JSON.stringify(window.__perf ?? {})');
    const initial = networkSummary();
    await merge();
    const p1 = await platformFonts();

    // 交互态：滚动、展开 details、aria-expanded、放大图、aria-pressed（切视图/筛选）
    await evaluate('window.scrollTo(0, document.body.scrollHeight)');
    await wait(500);
    await merge();
    await evaluate('window.scrollTo(0, 0)');
    await evaluate("document.querySelectorAll('details').forEach((d) => { d.open = true; })");
    await evaluate("document.querySelectorAll('[aria-expanded=\"false\"]').forEach((b) => { if (b.tagName === 'BUTTON' || b.getAttribute('role') === 'button') b.click(); })");
    await wait(450);
    await merge();
    // 依次打开所有图放大弹窗（/figures 有 22 张图；图注在 figcaption 里，弹窗标题/描述也走 serif）
    const dialogCount = await evaluate("document.querySelectorAll('figure button[aria-label]').length");
    const dialogTexts = [];
    for (let di = 0; di < Math.min(Number(dialogCount) || 0, 40); di += 1) {
      const clicked = await evaluate(
        `(() => { const bs = [...document.querySelectorAll('figure button[aria-label]')]; const b = bs[${di}]; if (!b) return false; b.click(); return true; })()`,
      );
      if (!clicked) break;
      await wait(260);
      await merge();
      dialogTexts.push(await evaluate("(() => { const d = document.querySelector('[role=\"dialog\"]'); return d ? d.textContent || '' : ''; })()"));
      // 关闭：优先点弹窗内按钮；没有则按 Esc
      await evaluate("(() => { const d = document.querySelector('[role=\"dialog\"]'); if (!d) return; const b = d.querySelector('button'); if (b) b.click(); })()");
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
      await wait(120);
    }
    await evaluate("document.querySelectorAll('[aria-pressed=\"false\"]').forEach((b) => { if (b.tagName === 'BUTTON') b.click(); })");
    await wait(450);
    await merge();
    const p2 = await platformFonts();
    await wait(200);
    await wait(300);
    const finalNet = networkSummary();
    const perf2 = await evaluate('JSON.stringify(window.__perf ?? {})');
    if (finalNet.fonts && Object.keys(finalNet.fonts).length > fontRequestsSeen) fontRequestsSeen = Object.keys(finalNet.fonts).length;

    const chars = {
      sans: [...acc.sans].join(''),
      serif: [...acc.serif].join(''),
      mono: [...acc.mono].join(''),
    };
    const dialogText = dialogTexts.join('');
    // 弹窗内文本若因为 portal/过滤没被树遍历到，兜底并进 sans（标题/描述多数已被前一步采集）
    const dialogChars = [...new Set([...dialogText])].filter((c) => (c.codePointAt(0) ?? 0) >= 0x20).join('');

    const record = {
      route,
      lang,
      langAttr,
      finalPath,
      redirect: finalPath !== route,
      sans: chars.sans,
      serif: chars.serif,
      mono: chars.mono,
      dialogChars,
    };
    const fontMap = (nets) => Object.fromEntries(Object.entries(nets.fonts).map(([u, b]) => [u.replace(/^.*\/media\//, ''), b]));
    const m = {
      route,
      lang,
      langAttr,
      redirect: record.redirect,
      initial: {
        fontBytes: initial.fontBytes,
        fontCount: initial.fontCount,
        fonts: fontMap(initial),
        totalBytes: initial.total,
        byType: initial.byType,
      },
      full: {
        fontBytes: finalNet.fontBytes,
        fontCount: finalNet.fontCount,
        fonts: fontMap(finalNet),
        totalBytes: finalNet.total,
        byType: finalNet.byType,
      },
      cls: JSON.parse(perf2 || '{}').cls ?? 0,
      clsBeforeInteraction: JSON.parse(perf1 || '{}').cls ?? 0,
      lcp: JSON.parse(perf2 || '{}').lcp ?? 0,
      // 诊断用：首屏（交互前）的 layout-shift 明细；高 CLS 时看是字体换字还是图片/懒加载。
      shiftsBeforeInteraction: (JSON.parse(perf1 || '{}').shifts ?? []).slice(0, 8),
      platform: p1.agg,
      platformAfterInteraction: p2.agg,
      oddPlatformFonts: [...p1.odd, ...p2.odd].filter(
        (o, i, arr) => arr.findIndex((x) => x.platform === o.platform && x.tag === o.tag && x.text === o.text) === i,
      ),
      sampledNodes: p1.sampled + p2.sampled,
    };
    if (record.redirect) {
      console.log(`  ↷ ${lang} ${route} → ${finalPath}（跳过）`);
      continue;
    }
    routeData.push(record);
    measure.push(m);
    const totalFontKb = (finalNet.fontBytes / 1024).toFixed(1);
    const initFontKb = (initial.fontBytes / 1024).toFixed(1);
    const oddNames = [...new Set(m.oddPlatformFonts.map((o) => o.platform))];
    console.log(
      `  ${lang} ${route.padEnd(36)} init ${initFontKb.padStart(6)} KB / full ${totalFontKb.padStart(6)} KB  fonts=${finalNet.fontCount}  CLS ${m.clsBeforeInteraction.toFixed(4)} LCP ${String(m.lcp).padStart(4)}ms  sans ${chars.sans?.length ?? 0} serif ${chars.serif?.length ?? 0} mono ${chars.mono?.length ?? 0}${oddNames.length ? `  ⚠ fallback: ${oddNames.join(',')}` : ''}`,
    );
  }
}

await send('Network.setCookie', { name: 'csitp-lang', value: 'zh', domain: '127.0.0.1', path: '/' });
ws.close();

mkdirSync(dirname(OUT), { recursive: true });
mkdirSync(dirname(METRICS), { recursive: true });
writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), site: SITE, routes: routeData }, null, 0), 'utf8');
writeFileSync(METRICS, JSON.stringify({ generatedAt: new Date().toISOString(), site: SITE, throttleMbps: THROTTLE_MBPS, pages: measure }, null, 2), 'utf8');
console.log(`\n✓ 已写 ${OUT}（${routeData.length} 条路由×语言）`);
console.log(`✓ 已写 ${METRICS}（${measure.length} 条）`);
