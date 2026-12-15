import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import {
  ContractGlyph,
  LedgerGlyph,
  ReversalGlyph,
  SegmentGlyph,
} from '@/components/art/glyphs';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { DossierCover } from '@/components/dossier/DossierCover';
import { FolioLayout } from '@/components/dossier/FolioLayout';
import { Marginalia, MarginalNote } from '@/components/dossier/Marginalia';
import { Stamp } from '@/components/dossier/Stamp';
import { PreconditionGrid } from '@/components/sections/PreconditionGrid';
import { Badge } from '@/components/ui/badge';
import { DataTable } from '@/components/viz/DataTable';
import { Waterfall } from '@/components/viz/Waterfall';
import type { VizTone } from '@/components/viz/shared';
import { getReversals } from '@/lib/content';
import { getClaim, type ClaimId } from '@/lib/claims';
import { getFolioByHref } from '@/lib/folio';
import { OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { ClaimNumber } from './_components/ClaimStat';
import { LeadChapter } from './_components/LeadChapter';
import { getResearchCopy } from './_components/researchCopy';
import { SectionIndex } from './_components/SectionIndex';
import { ThesisBand } from './_components/ThesisBand';

const REVERSAL_TONES: readonly VizTone[] = ['brand', 'accent', 'warn', 'danger'];

/**
 * 链条三段：规范 → 工具 → 应用。箭头自绘，用 currentColor 跟随上下文色。
 *
 * 这里只保留顺序与图标；标题与正文在 `_components/researchCopy.ts` 里按 locale 取，
 * 不要再把中文写回页面常量——英文页会原样输出（审查报告 A-1）。
 */
const CHAIN = [
  { key: 'spec', glyph: ContractGlyph },
  { key: 'tool', glyph: LedgerGlyph },
  { key: 'apply', glyph: SegmentGlyph },
] as const;

/** 调用台账递进：每一级都同时给累计值与增量，只给其中一个就会读错。 */
/**
 * 调用台账递进。
 *
 * 两条硬约束（都来自 claims.json 的登记口径）：
 * 1. **各级单位不同**（次 / 次 / 个唯一 cell / 次请求），所以单位随每一级走，
 *    不能用一个统一的 "次" —— 否则会把 326,830 个 cell 渲染成「326,830 次」。
 * 2. **第 3 级（41 阶段覆盖普查）与前一级不可相加**：普查把 LLaVA-Med 记为 4,894，
 *    矩阵口径记为 5,294（含 400 例 NIH 子集），差 400。给它写增量会在页面上画出
 *    一条加不上的加法链，因此这一级只给累计值、不给 delta。
 */
const LEDGER_STEPS: readonly { id: ClaimId; deltaFrom?: ClaimId }[] = [
  { id: 'calls.six_model_matrix', deltaFrom: 'calls.six_model_matrix' },
  { id: 'calls.six_plus_seventh', deltaFrom: 'calls.llava_med_seventh' },
  { id: 'calls.stage41_census' },
  { id: 'calls.delivered_cells', deltaFrom: 'calls.delivered_cells' },
  { id: 'calls.known_requests_lower_bound', deltaFrom: 'calls.known_requests_lower_bound' },
];

// A 线 / B 线的四条读数行标签在 researchCopy.ts 里按 locale 给出；
// claim id 仍留在文案对象里，数字与单位照旧由 ClaimNumber → lib/claims 输出。

// 方法论对照的八行在 researchCopy.ts 里按 locale 给出；四列都不含数字，
// 避免在方法论页面制造新的口径负担。

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const copy = getResearchCopy(locale);
  const title = t['research.title'];
  const description = copy.meta.description;

  return {
    title,
    description,
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      url: '/research',
      title,
      description,
      images: [ogImagePath({ title, subtitle: description, kicker: copy.meta.kicker, locale })],
    },
    twitter: { card: 'summary_large_image', title, description },
    alternates: { canonical: '/research' },
  };
}

export default async function ResearchOverviewPage(): Promise<React.ReactElement> {
  const [locale, t, reversals] = await Promise.all([getLocale(), getServerDictionary(), getReversals()]);
  const folio = getFolioByHref('/research');
  const copy = getResearchCopy(locale);

  const ledger = LEDGER_STEPS.map((step) => {
    const claim = getClaim(step.id, locale);
    const delta = step.deltaFrom === undefined ? undefined : getClaim(step.deltaFrom, locale);

    return {
      label: claim.label[locale],
      value: typeof claim.value === 'number' ? claim.value : 0,
      delta:
        delta === undefined || step.id === step.deltaFrom || typeof delta.value !== 'number'
          ? undefined
          : delta.value,
      note: claim.context[locale],
      unit: claim.unitLabel[locale],
    };
  });

  const toc = [
    { id: 'chain', label: t['research.chain.title'] },
    { id: 'preconditions', label: t['research.preconditions.title'] },
    { id: 'lines', label: t['home.lines.title'] },
    { id: 'ledger', label: t['research.ledger.title'] },
    { id: 'methodology', label: copy.toc.methodology },
  ];

  // 边注栏同时承担「<1536 时的页内目录」：卷脊目录只在 2xl 出现，
  // 1280–1535 这一档（评审最常用的笔记本尺寸）需要另一个入口，且两份目录互斥、不同屏重复。
  const aside = (
    <div className="flex flex-col gap-4">
      <Marginalia title={copy.aside.title}>
        <MarginalNote term={copy.aside.chain.term}>{copy.aside.chain.body}</MarginalNote>
        <MarginalNote term={copy.aside.scope.term}>{copy.aside.scope.body}</MarginalNote>
        <MarginalNote term={copy.aside.validation.term}>{copy.aside.validation.body}</MarginalNote>
        <MarginalNote term={copy.aside.subvolume.term}>
          <span className="flex flex-col gap-1">
            <Link href="/research/a-line" className="tick-hover text-brand">
              {copy.aside.subvolume.aLine}
            </Link>
            <Link href="/research/b-line" className="tick-hover text-brand">
              {copy.aside.subvolume.bLine}
            </Link>
          </span>
        </MarginalNote>
      </Marginalia>
      <SectionIndex items={toc} label={copy.toc.label} />
    </div>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
      <div className="pt-6">
        <Breadcrumbs
          items={[{ label: t['nav.home'], href: '/' }, { label: t['research.title'] }]}
          ariaLabel={copy.breadcrumbsLabel}
        />
        {/* 封面保留 h1：本卷第一节的标题是「规范 → 工具 → 应用」，与卷名「研究总览」不同字，
            所以不需要 titleTakenByFirstSection（它会省 35px，但会把全页唯一的 h1 挪进正文）。
            同屏只有封面一个 30px+ 标题，第一节的 40px 标题与它不构成重复。 */}
        {folio === undefined ? null : <DossierCover folio={folio} className="mt-4 gap-4 pb-5" />}
      </div>

      {/* 结论先行：封面之后第一屏就要让读者知道这一卷要证明什么 */}
      <ThesisBand className="mt-6" term={copy.thesis.term}>
        {copy.thesis.body}
      </ThesisBand>

      {/* 首章用 LeadChapter：比 Section 少 100 余 px 的空档，
          首屏就能露出三张链条卡片，而不是只露一个标题。 */}
      <LeadChapter
        id="chain"
        index="01"
        eyebrow={t['research.chain.title']}
        title={copy.chain.title}
        className="mt-8"
      >
        <ol className="grid gap-6 lg:grid-cols-3">
          {CHAIN.map((stage, index) => {
            const Glyph = stage.glyph;
            const card = copy.chain.cards[stage.key];
            return (
              <li key={stage.key} className="flex flex-col gap-2.5 border-t border-line pt-4">
                <div className="flex items-center gap-2">
                  <span className="label-num text-fg-subtle">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <Glyph className="size-4 text-brand" />
                </div>
                <h3 className="font-serif text-lg font-semibold text-fg">{card.title}</h3>
                <p className="text-sm leading-relaxed text-fg-muted">{card.body}</p>
              </li>
            );
          })}
        </ol>
      </LeadChapter>

      <Section
        id="preconditions"
        index="02"
        tier="sm"
        eyebrow={t['research.preconditions.title']}
        title={copy.preconditions.title}
        description={copy.preconditions.description}
      >
        <PreconditionGrid
          items={reversals.map((reversal, index) => ({
            code: reversal.code,
            title: reversal.title[locale],
            description: reversal.precondition[locale],
            failureExample: reversal.naiveConclusion[locale],
            // 「失败示例」前缀由调用方本地化：组件是 client 组件，拿不到服务端字典。
            failureLabel: copy.preconditions.failureLabel,
            tone: REVERSAL_TONES[index % REVERSAL_TONES.length] ?? 'brand',
          }))}
        />
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <ReversalGlyph className="size-4 text-fg-subtle" />
          <p className="text-sm leading-relaxed text-fg-muted">{copy.preconditions.footnote}</p>
          <Link
            href="/reversals"
            className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand"
          >
            {copy.preconditions.link}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </Section>

      <Section
        id="lines"
        index="03"
        tier="sm"
        eyebrow={t['home.lines.title']}
        title={copy.lines.title}
        description={copy.lines.description}
      >
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="flex flex-col gap-4 border-t border-line pt-5">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="brand">{t['research.lineA.title']}</Badge>
              <h3 className="font-serif text-xl font-bold text-fg">{t['home.lines.a.title']}</h3>
            </div>
            <p className="text-sm leading-relaxed text-fg-muted">{t['home.lines.a.desc']}</p>
            <dl className="flex flex-col gap-2">
              {copy.lines.a.rows.map((row) => (
                <div
                  key={row.id}
                  className="flex items-baseline justify-between gap-3 border-b border-line pb-2"
                >
                  <dt className="text-sm text-fg-muted">{row.label}</dt>
                  <dd>
                    <ClaimNumber
                      id={row.id}
                      locale={locale}
                      size="sm"
                      tone={row.id === 'reversal.r1_models_blind' ? 'accent' : 'fg'}
                    />
                  </dd>
                </div>
              ))}
            </dl>
            <Link
              href="/research/a-line"
              className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand"
            >
              {copy.lines.a.link}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex flex-col gap-4 border-t border-line pt-5">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="accent">{t['research.lineB.title']}</Badge>
              <Stamp label={copy.lines.negativeStamp} tone="negative" />
              <h3 className="font-serif text-xl font-bold text-fg">{t['home.lines.b.title']}</h3>
            </div>
            <p className="text-sm leading-relaxed text-fg-muted">{t['home.lines.b.desc']}</p>
            <dl className="flex flex-col gap-2">
              {copy.lines.b.rows.map((row) => (
                <div
                  key={row.id}
                  className="flex items-baseline justify-between gap-3 border-b border-line pb-2"
                >
                  <dt className="text-sm text-fg-muted">{row.label}</dt>
                  <dd>
                    <ClaimNumber
                      id={row.id}
                      locale={locale}
                      size="sm"
                      tone={row.id === 'prereg.c1_observed_delta_qwk' ? 'danger' : 'fg'}
                    />
                  </dd>
                </div>
              ))}
            </dl>
            <Link
              href="/research/b-line"
              className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand"
            >
              {copy.lines.b.link}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Section>

      <Section
        id="ledger"
        index="04"
        tier="sm"
        eyebrow={t['research.ledger.title']}
        title={copy.ledger.title}
        description={copy.ledger.description}
      >
        <Waterfall
          steps={ledger}
          ariaLabel={copy.ledger.ariaLabel}
          descriptionTemplate={copy.ledger.descriptionTemplate}
        />
      </Section>

      <Section
        id="methodology"
        index="05"
        tier="sm"
        eyebrow={copy.methodology.eyebrow}
        title={copy.methodology.title}
        description={copy.methodology.description}
      >
        <DataTable
          caption={copy.methodology.caption}
          columns={[
            { key: 'topic', label: copy.methodology.columns[0] },
            { key: 'selfReport', label: copy.methodology.columns[1] },
            { key: 'falsifiable', label: copy.methodology.columns[2] },
            { key: 'ours', label: copy.methodology.columns[3] },
          ]}
          rows={copy.methodology.rows.map((row) => ({ ...row }))}
        />
      </Section>
    </FolioLayout>
  );
}
