import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { GridBackdrop } from '@/components/art/GridBackdrop';
import { GlowOrb } from '@/components/art/GlowOrb';
import { requireAdmin } from '@/lib/server/auth';
import { getServerDictionary } from '@/lib/i18n/server';
import { LoginForm } from './_components/LoginForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '管理员登录',
  robots: { index: false, follow: false },
};

interface PageProps {
  searchParams: Promise<{ next?: string }>;
}

/** 只允许站内相对路径：next 来自 query，直接跳外部就成开放重定向了。 */
function sanitizeNext(raw: string | undefined): string {
  if (raw === undefined || raw.length === 0 || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/admin';
  }

  return raw;
}

export default async function LoginPage({ searchParams }: PageProps): Promise<React.ReactElement> {
  const [params, t] = await Promise.all([searchParams, getServerDictionary()]);
  const next = sanitizeNext(params.next);

  const session = await requireAdmin(await cookies());
  if (session.ok) {
    redirect(next);
  }

  return (
    <div className="relative flex min-h-dvh items-center justify-center px-4 py-16">
      <GridBackdrop aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-50" />
      <GlowOrb aria-hidden="true" tone="brand" className="pointer-events-none absolute top-1/4 left-1/2 -z-10 -translate-x-1/2" />

      <LoginForm
        next={next}
        labels={{
          title: t['admin.login.title'],
          subtitle: t['admin.login.subtitle'],
          password: t['admin.login.password'],
          submit: t['admin.login.submit'],
          rateLimited: t['admin.login.error.rateLimited'],
          invalid: t['admin.login.error.invalid'],
        }}
      />
    </div>
  );
}
