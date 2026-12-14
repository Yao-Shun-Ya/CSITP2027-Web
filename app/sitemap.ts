import type { MetadataRoute } from 'next';
import { getNewsList, getSite } from '@/lib/content';
import { absoluteUrl } from '@/lib/seo/site-url';

type ChangeFrequency = MetadataRoute.Sitemap[number]['changeFrequency'];

interface StaticRoute {
  path: string;
  changeFrequency: ChangeFrequency;
  priority: number;
}

/** 静态路由：变更频率与权重按「多久会变」和「对外多重要」两件事定，不平均分配。 */
const STATIC_ROUTES: readonly StaticRoute[] = [
  { path: '/', changeFrequency: 'weekly', priority: 1 },
  { path: '/research', changeFrequency: 'monthly', priority: 0.9 },
  { path: '/research/a-line', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/research/b-line', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/reversals', changeFrequency: 'monthly', priority: 0.9 },
  { path: '/figures', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/artifacts', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/verify', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/pulse', changeFrequency: 'daily', priority: 0.6 },
  { path: '/milestones', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/team', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/news', changeFrequency: 'daily', priority: 0.7 },
  { path: '/guestbook', changeFrequency: 'daily', priority: 0.6 },
  { path: '/compliance', changeFrequency: 'monthly', priority: 0.8 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [site, news] = await Promise.all([getSite(), getNewsList()]);
  const lastModified = new Date(site.updatedAt);

  // sitemap 协议要求 <loc> 是绝对 URL；Next.js 不会用 metadataBase 自动补全。
  // 所有 url 统一过 absoluteUrl()，域名只由 NEXT_PUBLIC_SITE_URL 决定。
  const statics: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: absoluteUrl(route.path),
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  // 只收录已发布稿件；中英同 slug 的两份稿只出一条 URL（同一页面按语言取稿）。
  const seenSlugs = new Set<string>();
  const articles: MetadataRoute.Sitemap = news
    .filter((document) => document.frontmatter.status === 'published')
    .filter((document) => {
      if (seenSlugs.has(document.slug)) {
        return false;
      }
      seenSlugs.add(document.slug);
      return true;
    })
    .map((document) => ({
      url: absoluteUrl(`/news/${document.slug}`),
      lastModified: new Date(document.frontmatter.date),
      changeFrequency: 'monthly',
      priority: 0.6,
    }));

  return [...statics, ...articles];
}
