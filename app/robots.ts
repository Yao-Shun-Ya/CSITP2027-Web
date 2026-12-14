import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo/site-url';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      // `/api` 整段禁止抓取，但 `/api/og` 是分享卡图片，搜索引擎图片抓取需要它；
      // robots 以最长匹配优先，单独 Allow `/api/og` 不会放开其余 API。
      allow: ['/', '/api/og'],
      disallow: ['/admin', '/login', '/api'],
    },
    sitemap: `${getSiteUrl()}/sitemap.xml`,
  };
}
