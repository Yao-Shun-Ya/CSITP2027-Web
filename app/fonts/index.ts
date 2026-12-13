// 字体声明的唯一出口：变量名必须与 app/globals.css 的 @theme 保持一致
// （--font-noto-sans / --font-noto-serif / --font-jetbrains-mono），
// 这样 Tailwind 的 font-sans / font-serif / font-mono 才能拿到真实字族。
//
// ── 为什么从 next/font/google 换成 next/font/local（2026-12）───────────────
// 原来用 Google Fonts 的两个 CJK 家族，构建产物里有 208 个 unicode-range 分片、
// 首页一次访问要拉 22 个 woff2、合计 1287 KB —— 占整页传输量的 83%。
// 根因不是"分片策略错了"，而是 Google 的分片粒度与本站实际字符集不匹配：
// 本站只有 1,448 个唯一字符（其中 CJK 1,164），却被摊到二十多个 ~58 KB 的分片里。
//
// 现在改为**按本站实际字符集子集化**的本地字体：
//   noto-sans-sc-subset.woff2    374 KB（variable，wght 100–900）
//   noto-serif-sc-subset.woff2   487 KB（variable，wght 100–900）
//   jetbrains-mono-latin.woff2    40 KB
// 首页字体请求从 22 个分片降到 3 个文件、传输量从 1287 KB 降到约 900 KB（-30%），
// 而且构建不再依赖外网（原来 next/font/google 在构建期需要下载字体，断网即构建失败）。
//
// 子集化管线见 `scripts/subset-fonts.ts`；字符集由 `scripts/collect-charset.ts` 从
// content/ + messages/ + 源码中实际出现的字符汇总得到。**新增大量中文文案后需要重跑**，
// 否则新字符会回退到系统字体（不会报错，但字形会不一致）。
//
// preload 一律关闭：整份子集有 374–487 KB，preload 只会跟首屏抢带宽；
// display: swap + next/font 自动生成的 size-adjust 回退字体保证文字不会因为等字体而不可见，
// 实测 CLS 因此保持在 0.002 量级。
import localFont from 'next/font/local';

const sans = localFont({
  src: './noto-sans-sc-subset.woff2',
  variable: '--font-noto-sans',
  display: 'swap',
  weight: '100 900',
  preload: false,
  fallback: ['PingFang SC', 'Microsoft YaHei', 'ui-sans-serif', 'system-ui', 'sans-serif'],
});

const serif = localFont({
  src: './noto-serif-sc-subset.woff2',
  variable: '--font-noto-serif',
  display: 'swap',
  // 子集保留的 fvar 轴是 wght 200–900（Noto Serif SC 本身没有 100 档），
  // 这里必须与字体真实轴范围一致，否则 next/font 会报 weight 不匹配。
  weight: '200 900',
  preload: false,
  fallback: ['Songti SC', 'SimSun', 'ui-serif', 'serif'],
});

const mono = localFont({
  src: './jetbrains-mono-latin.woff2',
  variable: '--font-jetbrains-mono',
  display: 'swap',
  weight: '100 800',
  preload: false,
  fallback: ['ui-monospace', 'Cascadia Mono', 'Consolas', 'monospace'],
});

/** 挂到 <html className> 上；CSS 变量由此注入到 :root。 */
export const fontVariables: string = `${sans.variable} ${serif.variable} ${mono.variable}`;
