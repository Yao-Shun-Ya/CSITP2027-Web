import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import { MarkdownTable } from '@/components/markdown/MarkdownTable';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Container } from '@/components/layout/Container';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { getNewsBySlug, getNewsList } from '@/lib/content';
import { expandClaimPlaceholders } from '@/lib/claims';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { LOCALE_TAGS, type Locale } from '@/lib/i18n/config';
import { OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';

/**
 * 草稿/归档不可直链（AUDIT_eng E-7）：`generateStaticParams` 只列 published 的 slug，
 * 配合 `dynamicParams = false` 让未生成的 slug 在路由层直接 404。
 * 注意：真正让 `notFound()` 返回 HTTP 404（而不是 200 软 404）的，是移除根
 * `app/loading.tsx` 的流式骨架（AUDIT_content C-9）——有根 loading 时响应会先以 200
 * 发出，`notFound()` 到流式阶段才触发，改不了状态码。
 * 页面与 `generateMetadata` 里仍保留 status 判断，作为构建后内容被改成 draft 等情况的兜底。
 * 中英稿共用同一个 slug，所以这里按 slug 去重。
 */
export const dynamicParams = false;

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  const news = await getNewsList();
  const publishedSlugs = new Set(
    news.filter((doc) => doc.frontmatter.status === 'published').map((doc) => doc.slug),
  );

  return [...publishedSlugs].map((slug) => ({ slug }));
}

interface PageProps {
  params: Promise<{ slug: string }>;
}

/**
 * `category` 是中文自由文本（英文稿沿用中文值，与里程碑 `.en.mdx` 的先例一致），
 * 英文页渲染前映射成英文；未收录的新分类原样显示，不猜。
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

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getLocale();
  const [doc, t] = await Promise.all([getNewsBySlug(slug, locale), getServerDictionary()]);

  // 不存在与草稿/归档走同一分支：不泄露标题/摘要，并显式 noindex 兜底（C-9）。
  if (doc === null || doc.frontmatter.status !== 'published') {
    return {
      title: t['error.notFound.title'],
      robots: { index: false, follow: false },
    };
  }

  const title = doc.frontmatter.title;
  const description = doc.frontmatter.summary;
  const category = newsCategoryLabel(doc.frontmatter.category, locale);
  // 英文模式缺英文稿时回退中文：正文标 zh-CN，页面保留可读但退出索引（noindex, follow）。
  const isFallback = doc.frontmatter.lang !== locale;

  return {
    title,
    description,
    alternates: { canonical: `/news/${slug}` },
    robots: isFallback ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: {
      type: 'article',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      title,
      description,
      url: `/news/${slug}`,
      publishedTime: doc.frontmatter.date,
      images: [ogImagePath({ title, subtitle: description, kicker: category, locale })],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

interface DetailCopy {
  navLabel: string;
  prevLabel: string;
  nextLabel: string;
  notice: string;
  fallbackNotice: string;
}

const COPY: Record<Locale, DetailCopy> = {
  zh: {
    navLabel: '上下篇导航',
    prevLabel: '上一篇',
    nextLabel: '下一篇',
    notice: '动态记录的是站点层面的进展，不是论文发表信息；论文状态一律以「口径与声明」页为准。',
    fallbackNotice: '本文目前只有英文版，以下为英文原文；中文版发布后会自动切回中文。',
  },
  en: {
    navLabel: 'Previous and next entry',
    prevLabel: 'Previous entry',
    nextLabel: 'Next entry',
    notice:
      'News entries record site-level progress, not paper publication status; the Claims page is authoritative for paper status.',
    fallbackNotice:
      'This entry is currently available in Chinese only; no English edition has been published yet. The Chinese original is shown below.',
  },
};

export default async function NewsDetailPage({ params }: PageProps): Promise<React.ReactElement> {
  const { slug } = await params;
  const locale = await getLocale();
  const [t, doc] = await Promise.all([getServerDictionary(), getNewsBySlug(slug, locale)]);

  // 草稿/归档不可直链（E-7）：路由层已拦，这里再兜一层，不泄露正文。
  if (doc === null || doc.frontmatter.status !== 'published') {
    notFound();
  }

  const docLang = doc.frontmatter.lang;
  const isFallback = docLang !== locale;
  const copy = COPY[locale];
  const category = newsCategoryLabel(doc.frontmatter.category, locale);

  // 上下篇导航按「当前正文的语言」取同语言列表：回退中文稿时导航也跟着中文，不混语言。
  const all = await getNewsList({ lang: docLang });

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
    inLanguage: LOCALE_TAGS[docLang],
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
        {isFallback ? (
          <p className="surface-paper mt-8 p-4 text-sm leading-relaxed text-fg-muted" role="note">
            {copy.fallbackNotice}
          </p>
        ) : null}

        {/* 正文字数与语言：文章可能是中文而界面是英文，lang 属性交给读屏器正确发音。 */}
        <article
          lang={LOCALE_TAGS[docLang]}
          aria-labelledby="article-title"
          className="py-12"
        >
          <header className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Badge variant="brand">
                <span className="sr-only">{t['news.category']}</span>
                {category}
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
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeSanitize]}
              components={{
                // GFM 表格包一层可横滑容器；数据仍来自 content/news/*.mdx。
                table: (props) => (
                  <MarkdownTable
                    {...props}
                    label={locale === 'zh' ? '表格，可横向滚动' : 'Table, scroll horizontally'}
                    hint={locale === 'zh' ? '← 左右滑动查看完整表格 →' : '← Scroll sideways for the full table →'}
                  />
                ),
              }}
            >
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
                        <span className="sr-only">{copy.prevLabel}: </span>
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
                        <span className="sr-only">{copy.nextLabel}: </span>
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
