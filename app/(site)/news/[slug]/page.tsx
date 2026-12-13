import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Container } from '@/components/layout/Container';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { getNewsBySlug, getNewsList } from '@/lib/content';
import { expandClaimPlaceholders } from '@/lib/claims';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import type { Locale } from '@/lib/i18n/config';

export const dynamic = 'force-static';

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const news = await getNewsList();

  return news.filter((doc) => doc.frontmatter.status === 'published').map((doc) => ({ slug: doc.slug }));
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const [doc, t] = await Promise.all([getNewsBySlug(slug), getServerDictionary()]);

  if (doc === null) {
    return { title: t['error.notFound.title'] };
  }

  const title = doc.frontmatter.title;
  const description = doc.frontmatter.summary;

  return {
    title,
    description,
    alternates: { canonical: `/news/${slug}` },
    openGraph: {
      type: 'article',
      title,
      description,
      url: `/news/${slug}`,
      publishedTime: doc.frontmatter.date,
      images: [`/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}&kicker=${encodeURIComponent(doc.frontmatter.category)}`],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

interface DetailCopy {
  navLabel: string;
  prevLabel: string;
  nextLabel: string;
  notice: string;
}

const COPY: Record<Locale, DetailCopy> = {
  zh: {
    navLabel: '上下篇导航',
    prevLabel: '上一篇',
    nextLabel: '下一篇',
    notice: '动态记录的是站点层面的进展，不是论文发表信息；论文状态一律以「口径与声明」页为准。',
  },
  en: {
    navLabel: 'Previous and next entry',
    prevLabel: 'Previous entry',
    nextLabel: 'Next entry',
    notice:
      'News entries record site-level progress, not paper publication status; the Claims page is authoritative for paper status.',
  },
};

export default async function NewsDetailPage({ params }: PageProps): Promise<React.ReactElement> {
  const { slug } = await params;
  const [locale, t, doc] = await Promise.all([getLocale(), getServerDictionary(), getNewsBySlug(slug)]);
  const all = await getNewsList({ lang: locale });

  if (doc === null) {
    notFound();
  }

  const copy = COPY[locale];

  const published = all
    .filter((item) => item.frontmatter.status === 'published')
    .sort((a, b) => b.frontmatter.date.localeCompare(a.frontmatter.date));

  const index = published.findIndex((item) => item.slug === slug);
  const previous = index >= 0 ? published[index + 1] : undefined;
  const next = index > 0 ? published[index - 1] : undefined;

  // datePublished 用的是站点发布日，不是论文发表日：语义正确，不制造"已发表"的假象。
  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: doc.frontmatter.title,
    description: doc.frontmatter.summary,
    datePublished: doc.frontmatter.date,
    inLanguage: doc.frontmatter.lang,
    author: { '@type': 'Person', name: '黄宇普' },
    keywords: doc.frontmatter.tags.join(', '),
  };

  return (
    <>
      <Container size="md" className="pt-8">
        <Breadcrumbs
          items={[
            { label: t['nav.home'], href: '/' },
            { label: t['nav.news'], href: '/news' },
            { label: doc.frontmatter.title },
          ]}
        />
      </Container>

      <Container size="md">
        {/* 正文字数与语言：文章可能是中文而界面是英文，lang 属性交给读屏器正确发音。 */}
        <article
          lang={doc.frontmatter.lang === 'zh' ? 'zh-CN' : 'en-US'}
          aria-labelledby="article-title"
          className="py-12"
        >
          <header className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Badge variant="brand">
                <span className="sr-only">{t['news.category']}</span>
                {doc.frontmatter.category}
              </Badge>
              <span className="flex items-center gap-2">
                <span className="eyebrow text-fg-subtle">{t['news.publishedAt']}</span>
                <time dateTime={doc.frontmatter.date} className="label-num text-fg-subtle">
                  {doc.frontmatter.date}
                </time>
              </span>
            </div>

            <h1
              id="article-title"
              className="font-serif text-3xl leading-tight font-bold text-fg sm:text-4xl"
            >
              {doc.frontmatter.title}
            </h1>

            <p className="text-base leading-relaxed text-fg-muted">{doc.frontmatter.summary}</p>

            <div className="flex flex-wrap items-center gap-2">
              <span className="eyebrow text-fg-subtle">{t['news.tags']}</span>
              {doc.frontmatter.tags.map((tag) => (
                <Badge key={tag} variant="outline">
                  {tag}
                </Badge>
              ))}
            </div>
          </header>

          {/*
            Markdown 从 h2 起：h1 是这一页的标题。
            正文经 rehype-sanitize，不允许注入原始 HTML。
          */}
          <div className="prose-site mt-10">
            <ReactMarkdown rehypePlugins={[rehypeSanitize]}>
              {expandClaimPlaceholders(doc.body, locale)}
            </ReactMarkdown>
          </div>

          <p className="mt-10 border-t border-line pt-4 text-xs leading-relaxed text-fg-subtle">{copy.notice}</p>

          {previous === undefined && next === undefined ? null : (
            <nav
              aria-label={copy.navLabel}
              className={cn(
                'mt-8 grid gap-4',
                previous !== undefined && next !== undefined && 'sm:grid-cols-2',
              )}
            >
              {previous === undefined ? null : (
                <Card interactive>
                  <CardHeader>
                    <CardDescription className="flex items-center gap-1.5">
                      <ArrowLeft className="size-3.5" aria-hidden="true" />
                      {copy.prevLabel}
                    </CardDescription>
                    <CardTitle className="text-base">
                      <Link
                        href={`/news/${previous.slug}`}
                        className="transition-colors duration-fast hover:text-brand"
                      >
                        <span className="sr-only">{copy.prevLabel}：</span>
                        {previous.frontmatter.title}
                      </Link>
                    </CardTitle>
                    <time dateTime={previous.frontmatter.date} className="label-num text-fg-subtle">
                      {previous.frontmatter.date}
                    </time>
                  </CardHeader>
                </Card>
              )}

              {next === undefined ? null : (
                <Card interactive>
                  <CardHeader>
                    <CardDescription className="flex items-center justify-end gap-1.5">
                      {copy.nextLabel}
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </CardDescription>
                    <CardTitle className="text-right text-base">
                      <Link
                        href={`/news/${next.slug}`}
                        className="transition-colors duration-fast hover:text-brand"
                      >
                        <span className="sr-only">{copy.nextLabel}：</span>
                        {next.frontmatter.title}
                      </Link>
                    </CardTitle>
                    <time
                      dateTime={next.frontmatter.date}
                      className="label-num text-right text-fg-subtle"
                    >
                      {next.frontmatter.date}
                    </time>
                  </CardHeader>
                </Card>
              )}
            </nav>
          )}

          <div className="mt-8">
            <Button asChild variant="secondary">
              <Link href="/news">
                <ArrowLeft className="size-4" aria-hidden="true" />
                {t['news.backToList']}
              </Link>
            </Button>
          </div>
        </article>
      </Container>

      <script type="application/ld+json">{JSON.stringify(articleJsonLd)}</script>
    </>
  );
}
