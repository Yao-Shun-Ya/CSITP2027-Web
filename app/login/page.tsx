import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { GridBackdrop } from '@/components/art/GridBackdrop';
import { GlowOrb } from '@/components/art/GlowOrb';
import { requireAdmin } from '@/lib/server/auth';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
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

/**
 * 只允许站内相对路径：next 来自 query，直接跳外部就成开放重定向了。
 *
 * ⚠️ 只查 `startsWith('/')` 与 `startsWith('//')` 不够：
 * 浏览器把 `/[反斜杠]evil.example` 当作协议相对 URL（等价于 `//evil.example`），
 * `location = '/\\evil.example'` 会跳去站外。所以反斜杠、控制字符一律拒绝；
 * 再用白名单字符集兜底——路径只该有字母数字与 `-_/`，查询串只该有 `-_=&%.`。
 */
function sanitizeNext(raw: string | undefined): string {
  if (raw === undefined || raw.length === 0 || raw.length > 512) {
    return '/admin';
  }

  // 控制字符（含换行）与反斜杠：任何解析器差异都可能被拿来做跳板。
  if (/[\u0000-\u001f\\]/.test(raw)) {
    return '/admin';
  }

  // 必须是站内路径：单个 / 开头（// 与 /\ 已在上一步挡掉）。
  if (!raw.startsWith('/') || raw.startsWith('//')) {
    return '/admin';
  }

  // 白名单：路径段 + 可选查询串 + 可选锚点。其它字符（@、:、空格）一律拒绝。
  if (!/^\/[A-Za-z0-9_\-/]*(\?[A-Za-z0-9_\-=&%.]*)?(#[A-Za-z0-9_\-]*)?$/.test(raw)) {
    return '/admin';
  }

  return raw;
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
