import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { AdminNav } from './_components/AdminNav';
import { requireAdmin } from '@/lib/server/auth';
import { getServerDictionary } from '@/lib/i18n/server';

export const dynamic = 'force-dynamic';

/**
 * 布局层再验一次会话：proxy.ts 只看 Cookie 是否存在，
 * 伪造一个同名 Cookie 就能过那一关，真正的闸门在这里。
 */
export default async function AdminLayout({
  children,
}: Readonly<{ children: ReactNode }>): Promise<React.ReactElement> {
  const [t, session] = await Promise.all([getServerDictionary(), requireAdmin(await cookies())]);

  if (!session.ok) {
    redirect('/login?next=/admin');
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <AdminNav
        items={[
          { href: '/admin', label: t['admin.nav.dashboard'] },
          { href: '/admin/content', label: t['admin.nav.content'] },
          { href: '/admin/feedback', label: t['admin.nav.feedback'] },
          { href: '/admin/analytics', label: t['admin.nav.analytics'] },
        ]}
        logoutLabel={t['admin.logout']}
        homeLabel={t['nav.home']}
      />
      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
