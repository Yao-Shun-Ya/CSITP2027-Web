import type { Locale } from '@/lib/i18n/config';

/**
 * 站点公开地址与 Open Graph 取值的单一来源。
 *
 * 审查 C-7 / E-5：此前 sitemap、robots、root layout、BibTeX 各自读环境变量、
 * 各自写回退值，sitemap 甚至直接输出相对路径。统一收在这里之后：
 * - `getSiteUrl()` 读 `NEXT_PUBLIC_SITE_URL`，去尾斜杠；未设置时回退到本地预览地址；
 * - `absoluteUrl()` 只用于必须给绝对 URL 的场合（sitemap 的 `<loc>`）；
 * - OG 的 `locale` / `siteName` / 图片地址也只在这里拼，页面不再手写品牌名。
 *
 * 部署时由运维把 `NEXT_PUBLIC_SITE_URL` 设为真实公开域名并重新构建；
 * 本文件不读 `.env.local`，也不写死任何生产域名。
 */

/** 仅本地预览用的兜底地址；不是生产域名。 */
export const DEFAULT_SITE_URL = 'http://localhost:3000';

/** 读取站点公开根地址：去掉尾部斜杠；空串与未设置一样回退。 */
export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const base = configured !== undefined && configured.length > 0 ? configured : DEFAULT_SITE_URL;

  return base.replace(/\/+$/, '');
}

/** 把站内路径补成绝对 URL；`new URL` 会保留根路径 `/`。 */
export function absoluteUrl(path: string): string {
  return new URL(path, `${getSiteUrl()}/`).toString();
}

/** Open Graph 的 locale 用下划线写法（`zh_CN` / `en_US`），与 BCP 47 的 `zh-CN` 不同。 */
export const OG_LOCALE: Record<Locale, 'zh_CN' | 'en_US'> = {
  zh: 'zh_CN',
  en: 'en_US',
};

/** `og:site_name` 与分享卡页脚共用的品牌短名；与 root layout 的 BRAND 保持一致。 */
export const OG_SITE_NAME: Record<Locale, string> = {
  zh: '契约化审计与决策对齐',
  en: 'Contractual Auditing for Medical Imaging AI',
};

interface OgImageOptions {
  title: string;
  subtitle: string;
  kicker: string;
  locale: Locale;
}

/**
 * 生成 `/api/og` 的站内地址。
 *
 * `locale` 必须显式传入：图片路由是独立请求，读不到页面的语言 cookie，
 * 页脚品牌、默认文案与排版只能靠查询参数决定。/api/og 对未知 locale 回退到中文。
 */
export function ogImagePath({ title, subtitle, kicker, locale }: OgImageOptions): string {
  return `/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(subtitle)}&kicker=${encodeURIComponent(kicker)}&locale=${locale}`;
}
