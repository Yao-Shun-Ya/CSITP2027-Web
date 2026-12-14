import type { NextConfig } from 'next';

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: CSP },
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
      {
        // ⚠️ 必须是 `:path+`（一个或多个）而不是 `:path*`（零个或多个）：
        // `:path*` 会连 `/figures` 这个页面路由本身一起命中，
        // 于是 HTML 被套上 `immutable, max-age=31536000` —— 一年内浏览器都不再回源，
        // 换了部署之后旧 HTML 会去引用已删除的 chunk，表现就是「页面白屏、刷新也没用」。
        // 静态资源目录需要长缓存，页面本身不需要。
        source: '/figures/:path+',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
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
