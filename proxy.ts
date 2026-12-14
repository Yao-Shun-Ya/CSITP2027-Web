import { NextResponse, type NextRequest } from 'next/server';
import { verifySessionToken } from '@/lib/server/session';

/**
 * Next 16 的 middleware 已更名为 proxy（运行在 Node.js 运行时）。
 *
 * ## 一、后台鉴权：必须验签，不能只看 Cookie 存在
 *
 * 早前这里只做 `cookies.has('csitp_session')`，把真正的校验交给
 * `app/(admin)/admin/layout.tsx` 里的 `requireAdmin()`。问题是 App Router
 * **layout 与 page 是并行渲染的**：layout 里的 `redirect()` 触发时，
 * page 的数据已经进了 RSC 流，响应是 200 + 后台正文（实测拿 `forged.invalid`
 * 就能读到留言审核页的 HTML 与数据）。视觉上随后会被跳到登录页，但数据已经发出去了。
 *
 * 所以闸门必须落在渲染**之前**：在这里用 `verifySessionToken()` 验 HMAC 签名与过期时间。
 * 校验失败 → 302 到登录页，page 根本不会开始渲染。
 *
 * 注：`verifySessionToken` 用的是 Web Crypto（`crypto.subtle`），
 * Node 运行时与 edge 运行时都可用；`SESSION_SECRET` 在 Node 运行时是**运行时读取**，
 * 不存在「构建机与运行机不一致」的问题（这也是 Next 16 把 proxy 改到 Node 运行时的好处）。
 * 若 `SESSION_SECRET` 缺失/过短，`verifySessionToken` 返回 null → 一律重定向登录（fail closed）。
 *
 * ## 二、CSP nonce（E-10）
 *
 * Next 只从**请求头** `Content-Security-Policy` 里提取 nonce，再自动给它自己注入的
 * RSC/flight 内联脚本与构建脚本补上 `nonce`（见 next/dist/server/app-render：
 * `parseRequestHeaders()` → `getScriptNonceFromHeader()`）。因此 per-request nonce
 * 必须在 proxy 里生成：把带 nonce 的 CSP 同时写进**请求头**（给 Next 渲染器）与
 * **响应头**（给浏览器），并用 `x-nonce` 把 nonce 传给根 layout 里手写的内联脚本。
 *
 * 生产 `script-src` 为 `'self' 'nonce-…'`，去掉 `'unsafe-inline'` 与 `'unsafe-eval'`
 * （也不加 `'strict-dynamic'`，原因见 buildCsp 注释）；dev 额外保留 `'unsafe-eval'`
 * （Turbopack 开发运行时需要）。
 * 静态资源、API、sitemap/robots/manifest 不经过 nonce（matcher 与 `isDocumentPath` 双重排除），
 * 避免给非 HTML 响应引入无意义的每请求头，也避免影响静态/元数据路由。
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // ── 既有 /admin 鉴权：保持原样（验签失败 → 302 /login?next=...） ──────────────
  if (pathname.startsWith('/admin')) {
    const token = request.cookies.get('csitp_session')?.value;
    const session = await verifySessionToken(token);

    if (session === null) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', request.nextUrl.pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 非页面请求不生成 nonce（matcher 已排除大部分，这里兜底 _next/静态文件/API）。
  if (!isDocumentPath(pathname)) {
    return NextResponse.next();
  }

  const nonce = createNonce();
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(NONCE_HEADER, nonce);
  // 关键：Next 读取的是**请求头**里的 CSP，从中取出 nonce 加到它自己的脚本上。
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  // 浏览器实际执行的是响应头里的 CSP。
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

const NONCE_HEADER = 'x-nonce';

/** Next 官方示例同款：16 字节随机数的 base64（不含 HTML 转义字符）。 */
function createNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString('base64');
}

function buildCsp(nonce: string): string {
  // 生产：`'self' 'nonce-…'`，无 unsafe-inline / unsafe-eval（也不加 strict-dynamic，见下）；
  // dev：Turbopack/HMR 需要 unsafe-eval（React Refresh、source map 等）。
  const devEval = process.env.NODE_ENV === 'production' ? '' : " 'unsafe-eval'";

  return [
    "default-src 'self'",
    // 为什么没有 `'strict-dynamic'`（与 Next 文档默认示例的差异，已实测）：
    // 按 CSP3，`'strict-dynamic'` 会允许**任何非 parser-inserted 脚本**执行——包括
    // `document.createElement('script')` 注入的内联脚本（实测在 nonce 页面上直接执行，
    // 且不产生 violation）。Next 生产运行时的 chunk 全部来自同源 `/_next/static/*`，
    // 由 `'self'` 放行即可（已实测首屏水合、客户端路由、主题切换、对话框均正常）；
    // 去掉 strict-dynamic 后，动态插入的内联脚本同样被拦，防御面更严。
    // 若将来引入 CDN/第三方脚本并需要动态加载，再评估加回（或为第三方单独列源）。
    `script-src 'self' 'nonce-${nonce}'${devEval}`,
    // 样式仍允许内联：React/motion 的 style 属性与 Radix 定位都依赖内联样式；
    // 样式注入不是脚本执行面，且现有内容层已禁止 raw HTML。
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
}

function isDocumentPath(pathname: string): boolean {
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    return false;
  }
  if (pathname.startsWith('/_next/')) {
    return false;
  }
  // 静态素材目录（页面路由只有 `/figures` 本身，没有子路径页面）。
  if (pathname.startsWith('/figures/') || pathname.startsWith('/papers/') || pathname.startsWith('/data/')) {
    return false;
  }
  // 带扩展名的请求一律视为静态文件/元数据路由（sitemap.xml、robots.txt、
  // manifest.webmanifest、favicon.ico 等），不参与 nonce。
  if (/\.[a-zA-Z0-9]+$/.test(pathname)) {
    return false;
  }
  return true;
}

export const config = {
  // 页面路由：排除 /api、/_next、素材目录与带扩展名的静态/元数据路径。
  // 注意 `/figures`（无斜杠）是页面，必须匹配；`/figures/...` 是静态素材，排除。
  // `/admin/:path*` 仍由 proxy() 里的验签逻辑保护。
  matcher: [
    '/((?!api|_next|figures/|papers/|data/|favicon\\.ico|sitemap\\.xml|robots\\.txt|manifest\\.webmanifest).*)',
  ],
};
