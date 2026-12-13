import type { Metadata, Viewport } from 'next';
// 全局样式必须从根 layout 引入：Next 只允许在根布局里 import 全局 CSS，
// 放到别处会在构建期报错。缺这一行则全站 Tailwind 失效，页面只剩无样式 HTML。
import './globals.css';
import { fontVariables } from '@/app/fonts';
import { MotionProvider } from '@/components/motion/MotionProvider';
import { SkipLink } from '@/components/layout/SkipLink';
import { AmbientStage } from '@/components/dossier/AmbientStage';
import { getSite } from '@/lib/content';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { LOCALE_TAGS } from '@/lib/i18n/config';
import { I18nProvider } from '@/lib/i18n/provider';
import { THEME_COLORS } from '@/lib/shared/theme-colors';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

/** 站点短名：长标题做 SEO，导航与页脚用短名，两处都必须稳定可读。 */
const SHORT_NAME = '契约化审计与决策对齐';
const ORCID_HREF = 'https://orcid.org/0009-0006-1226-8145';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: SHORT_NAME,
    template: `%s · ${SHORT_NAME}`,
  },
  description:
    '当一个评测数字被写进论文、或用于临床决策时，它的分母、对照、操作点和输出契约是否可复现、可审计？本项目用可证伪的检验替代不可证伪的自报。',
  applicationName: SHORT_NAME,
  authors: [{ name: '黄宇普', url: ORCID_HREF }],
  keywords: [
    '医学影像人工智能',
    '评测可审计',
    '分母口径',
    '契约化审计',
    '决策对齐',
    '睑板腺分割',
    '可复现性',
  ],
  openGraph: {
    type: 'website',
    locale: 'zh_CN',
    alternateLocale: ['en_US'],
    url: siteUrl,
    siteName: SHORT_NAME,
    title: SHORT_NAME,
    description:
      '当一个评测数字被写进论文、或用于临床决策时，它的分母、对照、操作点和输出契约是否可复现、可审计？本项目用可证伪的检验替代不可证伪的自报。',
    images: [`/api/og?title=${encodeURIComponent(SHORT_NAME)}`],
  },
  twitter: {
    card: 'summary_large_image',
  },
  alternates: {
    canonical: '/',
    languages: {
      'zh-CN': '/',
      'en-US': '/',
    },
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  colorScheme: 'light dark',
  width: 'device-width',
  initialScale: 1,
  // 地址栏 / 状态栏跟随主题底色，避免移动端出现一条突兀的白（或黑）边。
  // 色值镜像见 lib/shared/theme-colors.ts（改 CSS 的 --bg 时要同步）。
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLORS.light },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLORS.dark },
  ],
};

/**
 * 主题初始化必须早于首帧绘制：切换器把偏好写在 localStorage 与 cookie，
 * 而 class 只在客户端能定，所以这里用一段不含任何用户输入的固定脚本来补上。
 */
const THEME_INIT = `(function(){try{var t=localStorage.getItem('csitp-theme')||document.cookie.match(/csitp-theme=([^;]+)/)?.[1];if(t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark')}}catch(e){}})()`;

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): Promise<React.ReactElement> {
  const [site, locale, t] = await Promise.all([getSite(), getLocale(), getServerDictionary()]);

  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SHORT_NAME,
    url: siteUrl,
    description: site.description.zh,
    inLanguage: LOCALE_TAGS[locale],
  };

  const organization = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: site.project.name.zh,
    url: siteUrl,
  };

  const person = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: site.lead.name,
    alternateName: site.lead.nameEn,
    sameAs: [ORCID_HREF],
  };

  return (
    <html lang={LOCALE_TAGS[locale]} suppressHydrationWarning className={fontVariables}>
      <body>
        <script>{THEME_INIT}</script>
        <AmbientStage />
        {/*
          跳转链接必须包在一个 landmark 里：它渲染在 <header> 之前，
          裸放在 <body> 下会被 axe 判为 region（页面内容不在任何 landmark 内）。
          用一个只有一项的 nav 是标准做法——它的语义就是「跳转导航」。
        */}
        <nav aria-label={t['a11y.skipNav']}>
          <SkipLink label={t['a11y.skipToContent']} />
        </nav>
        <MotionProvider>
          <I18nProvider initialLocale={locale}>
            {children}
          </I18nProvider>
        </MotionProvider>
        <script type="application/ld+json">{JSON.stringify(website)}</script>
        <script type="application/ld+json">{JSON.stringify(organization)}</script>
        <script type="application/ld+json">{JSON.stringify(person)}</script>
      </body>
    </html>
  );
}
