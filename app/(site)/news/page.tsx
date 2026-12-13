import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getNewsList } from '@/lib/content';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { DossierCover, FolioLayout, Marginalia, MarginalNote } from '@/components/dossier';
import { getFolioByHref } from '@/lib/folio';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerDictionary();
  const title = t['news.title'];
  const description = t['news.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/news' },
    openGraph: {
      title,
      description,
      url: '/news',
      images: [`/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}&kicker=News`],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function NewsListPage(): Promise<React.ReactElement> {
  const [locale, t] = await Promise.all([getLocale(), getServerDictionary()]);
  const news = await getNewsList({ lang: locale });

  const published = news
    .filter((doc) => doc.frontmatter.status === 'published')
    .sort((a, b) => b.frontmatter.date.localeCompare(a.frontmatter.date));

  const folio = getFolioByHref('/news');
  const toc = [
    { id: 's1', label: t['news.title'] },
  ];

  const aside = (
    <Marginalia title="边注">
      <MarginalNote term="独立性">本卷自成一份，不依赖其他卷。</MarginalNote>
      <MarginalNote term="要点">三篇论文为未发表手稿，动态里不写已发表。</MarginalNote>
      <MarginalNote term="口径">页面上的数字全部经 <code className="label-num">lib/claims</code> 输出，并带出处。</MarginalNote>
    </Marginalia>
  );

  return (
      <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
        <div className="flex flex-col gap-2 pt-8">
          <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['news.title'] }]} />
          {folio === undefined ? null : <DossierCover folio={folio} />}
        </div>

        <Section index="01" id="s1" eyebrow={t['nav.news']} title={t['news.title']} description={t['news.subtitle']}>
          <p className="mb-8 font-mono text-sm text-fg-muted">
            {t['common.of'].replace('{total}', String(published.length))}
          </p>

          <div className="grid gap-6 lg:grid-cols-2">
            {published.map((doc) => (
              <Card key={doc.slug} interactive>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{doc.frontmatter.category}</Badge>
                    <span className="font-mono text-xs text-fg-subtle tabular">{doc.frontmatter.date}</span>
                  </div>
                  <CardTitle>
                    <Link
                      href={`/news/${doc.slug}`}
                      className="transition-colors duration-fast hover:text-brand"
                    >
                      {doc.frontmatter.title}
                    </Link>
                  </CardTitle>
                  <CardDescription>{doc.frontmatter.summary}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <div className="flex flex-wrap gap-1.5">
                    {doc.frontmatter.tags.map((tag) => (
                      <Badge key={tag} variant="outline">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                  <Link
                    href={`/news/${doc.slug}`}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-brand transition-colors duration-fast hover:text-fg"
                  >
                    {t['common.readMore']}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </Section>
    </FolioLayout>
  );
}
