import type { NextConfig } from 'next';

/**
 * 安全响应头（E-10）。
 *
 * **CSP 不在这里**：per-request nonce 只能在 `proxy.ts` 里生成——Next 只从**请求头**
 * `Content-Security-Policy` 中读取 nonce 并加到自己注入的 RSC/flight 脚本上
 * （`next/dist/server/app-render` 的 `getScriptNonceFromHeader()`），`next.config.ts`
 * 的 `headers()` 只能写响应头，无法让 Next 给脚本补 nonce。若这里再放一份静态 CSP，
 * 页面响应会出现两条 CSP（本文件的静态策略会迫使内联脚本继续被允许/或与 nonce 策略
 * 取交集），因此页面 CSP 统一由 `proxy.ts` 下发；静态资源/API 响应不需要 CSP。
 * 其余安全头对全部路由生效，保持原口径。
 */
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  /**
   * Next 16 默认把 localhost 与 127.0.0.1 / 局域网 IP 视为不同 origin，
   * 会以「cross-origin」为由拦掉 /_next/webpack-hmr 等 dev 资源；
   * 一旦被拦，客户端不水合，而首屏组件在山形动画里等挂载，页面就整片空白。
   * 把常用的本地入口显式放行，避免"用 IP 打开 dev 就白屏"这种假故障。
   */
  allowedDevOrigins: ['127.0.0.1', 'localhost', '192.168.31.100'],
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2560],
    imageSizes: [64, 128, 256, 384],
  },
  serverExternalPackages: ['better-sqlite3', 'sharp'],
  experimental: {
    /**
     * 这些包都发 barrel（`index.js` 里再 export 一堆子模块），没有这一步时
     * `import { X } from 'pkg'` 会把整个包塞进引用它的那个 chunk：
     * - `lucide-react`：图标按名 import，不优化会整包进首屏；
     * - `motion` / `motion/react`：只用到少数 hook 与 AnimatePresence；
     * - `recharts`：当前未使用，保留以防将来引入时回退。
     *
     * ⚠️ 试过把 `radix-ui` 加进这个列表：同一份源码连测两次，首屏 JS 与 chunk 划分完全一致（0 差异），
     * 说明 Turbopack 对 `import { Dialog } from 'radix-ui'` 已经按需摇树，加了只是多一层转换，故不加。
     */
    optimizePackageImports: ['lucide-react', 'motion', 'recharts'],
  },
  async headers() {
    return [
      { source: '/(.*)', headers: securityHeaders },
      /**
       * 缓存策略（E-11）：`public/figures`、`public/data` 的文件名**不带内容哈希**，
       * 且约定「文件名不能改」（figures.json/datasets.json 按路径引用），所以不能打
       * `immutable` / 一年：换图/换清单后老访客一年内看不到更新。
       *
       * 改成 `public, max-age=604800`（7 天）：Next 对 public 静态文件会同时返回
       * `ETag` 与 `Last-Modified`；7 天后浏览器会带条件请求重新验证。
       * ⚠️ 实测（R4-2）：Next 对 public 文件的**条件请求只认 `If-Modified-Since`** ——
       * 只发 `If-None-Match` 仍返回 200（浏览器两者同发时也是 200，因为 Next 优先按
       * Last-Modified 判定且未命中）。也就是说「7 天后其实是整包重下」而不是 304。
       * 这个行为无害（7 天才发生一次、文件名不变时内容也不会变），但不要把它写成
       * 「ETag 命中就 304」。要真正的 304 需要给文件名加内容哈希，不在当前约定内。
       *
       * `manifest.json` 是「文件清单」，更新频率与内容变更同步，单独给 `no-cache`
       * （每次请求都会重新验证；Last-Modified 未变时仍可 304）。
       *
       * ⚠️ 顺序：Next 的 headers 路由按配置顺序依次应用，`resHeaders[key] = value`
       * 后者覆盖前者（resolve-routes.js 的 handleRoute），所以具体规则必须排在
       * `/figures/:path+`、`/data/:path+` 泛匹配**之后**。已用 `curl -I` 验证实际响应头。
       */
      {
        source: '/figures/:path+',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }],
      },
      {
        source: '/figures/manifest.json',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
      {
        source: '/data/:path+',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }],
      },
      {
        source: '/data/manifest.json',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
      {
        // 论文 PDF：内容可能更新，缓存一天；且不让搜索引擎收录。
        source: '/papers/:path+',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400' },
          { key: 'X-Robots-Tag', value: 'noindex' },
        ],
      },
    ];
  },
};

export default nextConfig;
