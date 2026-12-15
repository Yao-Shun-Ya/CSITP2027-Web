import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { FolioLayout } from '@/components/dossier/FolioLayout';
import { Marginalia, MarginalNote } from '@/components/dossier/Marginalia';
import { Stamp } from '@/components/dossier/Stamp';
import { getFolioByHref } from '@/lib/folio';
import { OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { ALineBody } from './_components/ALineBody';
import { BLineBody } from './_components/BLineBody';
import { getLinesCopy } from './_components/linesCopy';
import { SectionIndex } from '../_components/SectionIndex';
import { ThesisBand } from '../_components/ThesisBand';

const LINES = ['a-line', 'b-line'] as const;

type Line = (typeof LINES)[number];

/**
 * 子卷的结构信息。
 *
 * 编号口径：子卷不另起分母，写成「第 01 卷 · 子卷 A」——
 * 全站分母只有 DossierCover 里一个（FOLIO_COUNT），子卷不再出现 "/ 12" 或 "/ 11"，
 * 这样「12 卷」「卷 02 / 12」「第 01 卷 · 子卷 A」三种说法才不打架。
 *
 * 这里只留结构与裁决位；卷名、问题、结论、目录、边注等文案全在 `_components/linesCopy.ts`
 * 里按 locale 取——写回本文件常量的话，英文页会原样输出中文。
 */
const LINE_STRUCTURE: Record<Line, { sub: 'A' | 'B'; negative: boolean }> = {
  'a-line': { sub: 'A', negative: false },
  'b-line': { sub: 'B', negative: true },
};

/** 子卷 → linesCopy.ts 里的文案分组。 */
const LINE_COPY_KEY: Record<Line, 'a' | 'b'> = {
  'a-line': 'a',
  'b-line': 'b',
};

function isLine(value: string): value is Line {
  return (LINES as readonly string[]).includes(value);
}

export function generateStaticParams(): { line: Line }[] {
  return LINES.map((line) => ({ line }));
}

/**
 * 只允许 generateStaticParams 里的 a-line / b-line（审查 C-9）。
 *
 * 软 404 的根因是根 `app/loading.tsx`：骨架先以 200 流式冲出，页面里的
 * `notFound()` 晚于响应头，状态码改不回 404（实测 200 + 骨架 + 404 文案）。
 * 修复分两层：
 * 1. 根 `app/loading.tsx` 已移除，`notFound()` 现在能在响应提交前返回 404；
 * 2. 这里再把参数限制在已生成集合内，未知子卷在路由层即被拦下，不进入页面渲染。
 */
export const dynamicParams = false;

interface LinePageProps {
  params: Promise<{ line: string }>;
}

export async function generateMetadata({ params }: LinePageProps): Promise<Metadata> {
  const { line } = await params;
  const locale = await getLocale();
  const copy = getLinesCopy(locale);

  if (!isLine(line)) {
    // 不存在的子卷：页面会 notFound()；这里先把 robots 关掉，避免流式响应下被收录。
    return { title: copy.common.notFoundTitle, robots: { index: false, follow: false } };
  }

  const meta = copy[LINE_COPY_KEY[line]];

  return {
    title: meta.metaTitle,
    description: meta.description,
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      url: `/research/${line}`,
      title: meta.metaTitle,
      description: meta.description,
      images: [ogImagePath({ title: meta.metaTitle, subtitle: meta.description, kicker: meta.kicker, locale })],
    },
    twitter: { card: 'summary_large_image', title: meta.metaTitle, description: meta.description },
    alternates: { canonical: `/research/${line}` },
  };
}

export default async function ResearchLinePage({ params }: LinePageProps): Promise<React.ReactElement> {
  const { line } = await params;

  if (!isLine(line)) {
    notFound();
  }

  const [locale, t] = await Promise.all([getLocale(), getServerDictionary()]);
  const copy = getLinesCopy(locale);
  const meta = copy[LINE_COPY_KEY[line]];
  const structure = LINE_STRUCTURE[line];
  const parent = getFolioByHref('/research');

  const aside = (
    <div className="flex flex-col gap-4">
      <Marginalia title={copy.common.asideTitle}>
        {meta.aside.map((note) => (
          <MarginalNote key={note.term} term={note.term}>
            {note.body}
          </MarginalNote>
        ))}
        <MarginalNote term={copy.common.relatedTitle}>
          <span className="flex flex-col gap-1">
            <Link href="/research" className="tick-hover text-brand">
              {t['research.title']}
            </Link>
            <Link href="/reversals" className="tick-hover text-brand">
              {t['reversals.title']}
            </Link>
            <Link href="/compliance" className="tick-hover text-brand">
              {t['compliance.title']}
            </Link>
          </span>
        </MarginalNote>
      </Marginalia>
      {/* 卷脊目录只在 2xl 出现，这一档（1280–1535）用边注栏加一份互斥的页内目录。 */}
      <SectionIndex items={meta.toc} label={copy.common.tocLabel} />
    </div>
  );

  return (
    <FolioLayout
      aside={aside}
      toc={meta.toc.map((item) => ({ ...item }))}
      folioNo={parent?.no}
      folioTitle={parent?.title[locale]}
    >
      <div className="pt-6">
        <Breadcrumbs
          items={[
            { label: t['nav.home'], href: '/' },
            { label: t['research.title'], href: '/research' },
            { label: meta.navLabel },
          ]}
          ariaLabel={t['a11y.breadcrumb']}
        />
      </div>

      {/* 子卷页眉：卷号 + 裁决章 + h1 + 一句话问题。
          它替代了原先整屏的 hero，首屏剩下的高度全部让给正文。 */}
      <header className="mt-5 flex flex-col gap-3.5">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="eyebrow text-fg-subtle">
            {copy.common.volumePrefix}{' '}
            <span className="label-num">{parent?.no ?? '01'}</span>
            {copy.common.volumeSuffix.length === 0 ? null : <> {copy.common.volumeSuffix}</>}
            {' '}
            {copy.common.subPrefix} <span className="label-num">{structure.sub}</span>
          </span>
          <span aria-hidden="true" className="h-px w-6 bg-rule" />
          <Stamp label={copy.common.selfContainedStamp} tone="info" />
          {structure.negative ? <Stamp label={copy.common.negativeStamp} tone="negative" /> : null}
        </p>

        <h1 className="font-serif text-4xl leading-[1.25] font-bold text-fg">{meta.title}</h1>
        <p className="max-w-3xl text-base leading-relaxed text-fg-muted">{meta.question}</p>
      </header>

      <ThesisBand className="mt-5" term={copy.common.thesisTerm}>
        {meta.thesis}
      </ThesisBand>

      {line === 'a-line' ? (
        <ALineBody locale={locale} copy={copy.a} common={copy.common} />
      ) : (
        <BLineBody locale={locale} copy={copy.b} common={copy.common} />
      )}
    </FolioLayout>
  );
}
