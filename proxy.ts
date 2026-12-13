import { NextResponse, type NextRequest } from 'next/server';

/**
 * Next 16 的 middleware 已更名为 proxy。
 *
 * 这里只做 Cookie **存在性**检查，不做签名校验：
 * 代理运行在 edge 运行时，会把 process.env 内联进产物，
 * 若构建机与运行机的 SESSION_SECRET 不一致，验签会永久失败并把管理员
 * 死循环弹回登录页。真正的验签在 lib/server/session.ts 里，
 * 由每个 Server Component / Server Action 自行完成。
 */
export function proxy(request: NextRequest): NextResponse {
  if (request.nextUrl.pathname.startsWith('/admin')) {
    const hasSession = request.cookies.has('csitp_session');
    if (!hasSession) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', request.nextUrl.pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*'],
};
