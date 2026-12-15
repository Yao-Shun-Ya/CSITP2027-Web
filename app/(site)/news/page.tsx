import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { getNewsList } from '@/lib/content';
import { OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { DossierCover } from '@/components/dossier/DossierCover';
import { FolioLayout } from '@/components/dossier/FolioLayout';
import { Marginalia, MarginalNote } from '@/components/dossier/Marginalia';
import { getFolioByHref } from '@/lib/folio';
import type { Locale } from '@/lib/i18n/config';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const title = t['news.title'];
  const description = t['news.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/news' },
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      url: '/news',
      title,
      description,
      images: [ogImagePath({ title, subtitle: description, kicker: 'News', locale })],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

interface NewsCopy {
  toc: string;
  listTitle: string;
  count: string;
  emptyTitle: string;
  emptyDescWithCount: string;
  emptyDescPlain: string;
  readMore: string;
  categoryLabel: string;
  dateLabel: string;
  aside: { independence: string; status: string; scope: string };
}

const COPY: Record<Locale, NewsCopy> = {
  zh: {
    toc: '按时间倒序',
    listTitle: '按时间倒序',
    count: '共 {count} 篇已发布记录',
    emptyTitle: '当前语言下还没有动态',
    emptyDescWithCount:
      '当前语言下暂时没有已发布记录。用顶栏的「切换语言」切到另一种语言，可以读到 {count} 篇已发布进展。',
    emptyDescPlain: '还没有已发布的进展记录。每一条动态都会在审核后按日期归档到这里。',
    readMore: '阅读全文',
    categoryLabel: '分类',
    dateLabel: '日期',
    aside: {
      independence: '本卷自成一份，不依赖其他卷。',
      status: '三篇论文为未发表手稿、尚未投稿、尚无平台编号；动态里不写已发表。',
      scope: '关键数字经 lib/claims 输出，带口径与禁止用法。',
    },
  },
  en: {
    toc: 'Newest first',
    listTitle: 'Newest first',
    count: '{count} published entries',
    emptyTitle: 'No news in this language yet',
    emptyDescWithCount:
      'No published entries in this language yet. Switch the language in the header to read {count} published posts in the other language.',
    emptyDescPlain: 'No published progress notes yet. Each entry is archived here by date after review.',
    readMore: 'Read the full post',
    categoryLabel: 'Category',
    dateLabel: 'Date',
    aside: {
      independence: 'This volume stands on its own; no other volume is required.',
      status:
        'The three papers are unpublished manuscripts, not submitted and with no platform identifier; news entries never describe them as published.',
      scope: 'Key numbers are emitted through lib/claims with their basis.',
    },
  },
};

/**
 * 动态的 `category` 是中文自由文本（英文稿沿用中文值，与里程碑 `.en.mdx` 的先例一致），
 * 因此在英文页渲染前映射成英文徽章；将来出现未收录的分类就原样显示，不猜。
 */
const NEWS_CATEGORY_LABELS: Readonly<Record<string, string>> = {
  申报: 'Application',
  研究: 'Research',
  阴性结果: 'Negative result',
  开源: 'Open source',
};

function newsCategoryLabel(category: string, locale: Locale): string {
  return locale === 'en' ? (NEWS_CATEGORY_LABELS[category] ?? category) : category;
}

function fill(template: string, count: number): string {
  return template.replace('{count}', String(count));
}

export default async function NewsListPage(): Promise<React.ReactElement> {
  const [locale, t] = await Promise.all([getLocale(), getServerDictionary()]);
  const copy = COPY[locale];

  // 当前语言一份 + 全量一份：空状态要如实说出另一种语言下有多少篇，而不是硬编码数字。
  const [localized, all] = await Promise.all([getNewsList({ lang: locale }), getNewsList()]);

  const published = localized
    .filter((doc) => doc.frontmatter.status === 'published')
    .sort((a, b) => b.frontmatter.date.localeCompare(a.frontmatter.date));

  const publishedElsewhere = all.filter(
    (doc) => doc.frontmatter.status === 'published' && doc.frontmatter.lang !== locale,
  ).length;

  const folio = getFolioByHref('/news');
  const toc = [{ id: 'list', label: copy.toc }];

  const aside = (
    <Marginalia title={locale === 'zh' ? '边注' : 'Margin'}>
      <MarginalNote term={locale === 'zh' ? '独立性' : 'Independence'}>{copy.aside.independence}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '要点' : 'Key point'}>{copy.aside.status}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '口径' : 'Scope'}>{copy.aside.scope}</MarginalNote>
    </Marginalia>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
      <div className="flex flex-col gap-2 pt-8">
        <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['news.title'] }]} />
        {folio === undefined ? null : <DossierCover folio={folio} />}
      </div>

      <Section
        id="list"
        index="01"
        eyebrow={t['nav.news']}
        title={copy.listTitle}
        description={t['news.subtitle']}
      >
        {published.length === 0 ? (
          <EmptyState
            title={copy.emptyTitle}
            description={
              publishedElsewhere > 0
                ? fill(copy.emptyDescWithCount, publishedElsewhere)
                : copy.emptyDescPlain
            }
          />
        ) : (
          <>
            <p className="label-num mb-6 text-fg-muted">{fill(copy.count, published.length)}</p>

            <ol className="flex flex-col divide-y divide-line border-t border-line">
              {published.map((doc) => (
                <li key={doc.slug} className="grid gap-3 py-6 sm:grid-cols-[9rem_1fr] sm:gap-8">
                  <div className="flex flex-row items-center gap-3 sm:flex-col sm:items-start sm:gap-2">
                    <span className="sr-only">{copy.dateLabel}</span>
                    <time dateTime={doc.frontmatter.date} className="label-num text-fg-muted">
                      {doc.frontmatter.date}
                    </time>
                    <Badge variant="brand">
                      <span className="sr-only">{copy.categoryLabel}</span>
                      {newsCategoryLabel(doc.frontmatter.category, locale)}
                    </Badge>
                  </div>

                  <div className="flex flex-col gap-2">
                    <h3 className="font-serif text-lg leading-snug font-semibold text-fg">
                      <Link
                        href={`/news/${doc.slug}`}
                        className="group inline-flex items-start gap-2 transition-colors duration-fast hover:text-brand"
                      >
                        {doc.frontmatter.title}
                        <span className="sr-only">（{copy.readMore}）</span>
                        <ArrowRight
                          aria-hidden="true"
                          className="mt-1.5 size-4 shrink-0 text-fg-subtle transition-transform duration-fast group-hover:translate-x-0.5 group-hover:text-brand"
                        />
                      </Link>
                    </h3>
                    <p className="max-w-3xl text-sm leading-relaxed text-fg-muted">{doc.frontmatter.summary}</p>
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}
      </Section>
    </FolioLayout>
  );
}
