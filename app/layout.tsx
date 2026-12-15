import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
// 全局样式必须从根 layout 引入：Next 只允许在根布局里 import 全局 CSS，
// 放到别处会在构建期报错。缺这一行则全站 Tailwind 失效，页面只剩无样式 HTML。
import './globals.css';
import { MotionProvider } from '@/components/motion/MotionProvider';
import { SkipLink } from '@/components/layout/SkipLink';
import { AmbientStage } from '@/components/dossier/AmbientStage';
import { getSite } from '@/lib/content';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { LOCALE_TAGS } from '@/lib/i18n/config';
import { I18nProvider } from '@/lib/i18n/provider';
import { THEME_COLORS } from '@/lib/shared/theme-colors';
import { getSiteUrl, ogImagePath } from '@/lib/seo/site-url';

const siteUrl = getSiteUrl();

/** 站点短名：长标题做 SEO，导航与页脚用短名，两处都必须稳定可读。 */
const ORCID_HREF = 'https://orcid.org/0009-0006-1226-8145';

/**
 * 文案按语言分包：`<title>`、description、keywords、OpenGraph 都要跟着 locale 走。
 *
 * 早前这些是模块级常量、写死中文 —— 英文页的浏览器标签页标题是
 * 「Milestones · 契约化审计与决策对齐」，分享卡片与搜索结果也全是中文。
 * 根 layout 本来就能读到 locale，所以改成 generateMetadata()。
 */
const BRAND = {
  zh: {
    short: '契约化审计与决策对齐',
    description:
      '当一个评测数字被写进论文、或用于临床决策时，它的分母、对照、操作点和输出契约是否可复现、可审计？本项目用可证伪的检验替代不可证伪的自报。',
    keywords: [
      '医学影像人工智能',
      '评测可审计',
      '分母口径',
      '契约化审计',
      '决策对齐',
      '睑板腺分割',
      '可复现性',
    ],
    author: '黄宇普',
    ogLocale: 'zh_CN',
  },
  en: {
    short: 'Contractual Auditing for Medical Imaging AI',
    description:
      'When an evaluation number is written into a paper or used for a clinical decision, are its denominator, controls, operating point and output contract reproducible and auditable? This project replaces unfalsifiable self-reports with falsifiable checks.',
    keywords: [
      'medical imaging AI',
      'auditable evaluation',
      'denominator scope',
      'contractual auditing',
      'decision alignment',
      'meibomian gland segmentation',
      'reproducibility',
    ],
    author: 'Koshun Huang',
    ogLocale: 'en_US',
  },
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const brand = BRAND[locale];

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: brand.short,
      template: `%s · ${brand.short}`,
    },
    description: brand.description,
    applicationName: brand.short,
    authors: [{ name: brand.author, url: ORCID_HREF }],
    keywords: [...brand.keywords],
    openGraph: {
      type: 'website',
      locale: brand.ogLocale,
      alternateLocale: [locale === 'zh' ? 'en_US' : 'zh_CN'],
      url: siteUrl,
      siteName: brand.short,
      title: brand.short,
      description: brand.description,
      images: [
        ogImagePath({
          title: brand.short,
          subtitle: brand.description,
          kicker: 'CSITP2027',
          locale,
        }),
      ],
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
    // 不在这里声明 robots：普通页默认就是 index/follow；而 404 走 Next 的 not-found
    // 边界时会注入 noindex，若根 layout 再写一份 index, follow，页面就会出现两条互相矛盾的
    // robots meta。需要 noindex 的页面（/login、动态路由的无效 slug）在自己的 metadata 里声明。
  };
}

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
  // E-10：proxy.ts 为每个页面请求生成 CSP nonce，并通过请求头 `x-nonce` 传进来；
  // 这里手写的内联脚本（主题初始化 + JSON-LD）必须带上同一个 nonce，否则会被
  // `script-src 'nonce-…' 'strict-dynamic'` 拦截（主题初始化被拦会导致暗色失效/闪白）。
  // 读 headers() 会让页面按请求动态渲染；站点页面本来就读 locale cookie（动态），无额外损失。
  const [site, locale, t, requestHeaders] = await Promise.all([
    getSite(),
    getLocale(),
    getServerDictionary(),
    headers(),
  ]);
  const nonce = requestHeaders.get('x-nonce') ?? undefined;

  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: BRAND[locale].short,
    url: siteUrl,
    description: site.description[locale],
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
    <html lang={LOCALE_TAGS[locale]} suppressHydrationWarning>
      <body>
        {/* suppressHydrationWarning：浏览器在 hydration 前会隐藏 nonce 属性（HTML 里仍是有效 nonce），
            React dev 比对 DOM 与 props 会误报 hydration mismatch；生产构建不受影响。 */}
        <script nonce={nonce} suppressHydrationWarning>
          {THEME_INIT}
        </script>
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
        {/*
          JSON-LD 是数据块（不执行），Chromium 实测不会因缺 nonce 触发 CSP 拦截；
          这里仍统一带上 nonce，保持「本文件所有内联 <script> 都显式声明来源」的口径。
        */}
        <script type="application/ld+json" nonce={nonce} suppressHydrationWarning>
          {JSON.stringify(website)}
        </script>
        <script type="application/ld+json" nonce={nonce} suppressHydrationWarning>
          {JSON.stringify(organization)}
        </script>
        <script type="application/ld+json" nonce={nonce} suppressHydrationWarning>
          {JSON.stringify(person)}
        </script>
      </body>
    </html>
  );
}
