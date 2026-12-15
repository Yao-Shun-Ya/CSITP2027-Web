import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { GridBackdrop } from '@/components/art/GridBackdrop';
import { GlowOrb } from '@/components/art/GlowOrb';
import { requireAdmin } from '@/lib/server/auth';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { sanitizeNext } from '@/lib/security/safe-next';
import { LoginForm } from './_components/LoginForm';

export const dynamic = 'force-dynamic';

/**
 * 标题必须按 locale 出：英文模式下这一页曾渲染成
 * 「管理员登录 · Contractual Auditing for Medical Imaging AI」。
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerDictionary();
  return {
    title: t['admin.login.title'],
    robots: { index: false, follow: false },
  };
}

interface CopyEntry {
  zh: string;
  en: string;
}

/**
 * 页面内的新增文案（中英双份）。
 * 登录页只服务后台，但语言开关是全站的，切到英文时这一页也必须成立。
 */
const COPY = {
  passwordHint: {
    zh: '口令只用于本站后台，不与其他账号共用。连续输错会被限流。',
    en: 'This passphrase only unlocks this site\u2019s admin. Repeated failures are rate-limited.',
  },
  showPassword: { zh: '显示口令', en: 'Show passphrase' },
  hidePassword: { zh: '隐藏口令', en: 'Hide passphrase' },
  successRedirect: { zh: '登录成功，正在进入后台…', en: 'Signed in. Redirecting to the admin…' },
  submitting: { zh: '登录中…', en: 'Signing in…' },
} satisfies Record<string, CopyEntry>;

interface PageProps {
  searchParams: Promise<{ next?: string }>;
}

export default async function LoginPage({ searchParams }: PageProps): Promise<React.ReactElement> {
  const [params, t, locale] = await Promise.all([searchParams, getServerDictionary(), getLocale()]);
  const next = sanitizeNext(params.next);

  const session = await requireAdmin(await cookies());
  if (session.ok) {
    redirect(next);
  }

  const text = (entry: CopyEntry): string => entry[locale];

  return (
    <main id="main-content" className="relative flex min-h-dvh items-center justify-center px-4 py-16">
      <GridBackdrop aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-50" />
      <GlowOrb aria-hidden="true" tone="brand" className="pointer-events-none absolute top-1/4 left-1/2 -z-10 -translate-x-1/2" />

      <LoginForm
        next={next}
        labels={{
          title: t['admin.login.title'],
          subtitle: t['admin.login.subtitle'],
          password: t['admin.login.password'],
          submit: t['admin.login.submit'],
          submitting: text(COPY.submitting),
          rateLimited: t['admin.login.error.rateLimited'],
          invalid: t['admin.login.error.invalid'],
          passwordHint: text(COPY.passwordHint),
          showPassword: text(COPY.showPassword),
          hidePassword: text(COPY.hidePassword),
          backHome: t['error.backHome'],
          successRedirect: text(COPY.successRedirect),
        }}
      />
    </main>
  );
}
