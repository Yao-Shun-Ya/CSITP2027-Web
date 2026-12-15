import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Section } from '@/components/layout/Section';
import { CompareFilm } from '@/components/dossier/CompareFilm';
import { FilmStrip } from '@/components/dossier/FilmStrip';
import { FolioLayout } from '@/components/dossier/FolioLayout';
import { HeroLightbox } from '@/components/dossier/HeroLightbox';
import { Marginalia, MarginalNote } from '@/components/dossier/Marginalia';
import { NegativePlate } from '@/components/dossier/NegativePlate';
import { OnboardingTrigger } from '@/components/dossier/OnboardingTrigger';
import { PathFinder } from '@/components/dossier/PathFinder';
import { Stamp } from '@/components/dossier/Stamp';
import type { PathGroup } from '@/components/dossier/PathFinder';
import { FigureCard } from '@/components/sections/FigureCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getFigures, getReversals, getSite, getTimeline, type Figure } from '@/lib/content';
import { getFolios, type FolioPathId } from '@/lib/folio';
import { formatClaim, getClaim, type ClaimId } from '@/lib/claims';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import type { Locale } from '@/lib/i18n/config';
import { OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';
import { DenominatorLens } from './_components/DenominatorLens';
import { getHomeCopy } from './_components/homeCopy';
import { pickLocalized } from '@/lib/shared/localized';

const FIGURE_FILES = ['fig01_four_reversals', 'fig02_responsiveness', 'fig05_blank_null'] as const;

/** 按文件名匹配：figures.json 的 id 是 slug，文件名才是稳定的锚点。 */
function pickFigures(all: Figure[]): Figure[] {
  return FIGURE_FILES.map((name) => all.find((figure) => figure.src.includes(name))).filter(
    (figure): figure is Figure => figure !== undefined,
  );
}

const DENOMINATOR_IDS = [
  'calls.six_model_matrix',
  'calls.bench_harness',
  'calls.six_plus_seventh',
  'calls.delivered_cells',
  'calls.known_requests_lower_bound',
] as const;

/** 首页三大数字：只放能撑住首屏结论的三条口径。 */
const STAT_IDS = [
  'calls.six_model_matrix',
  'calls.delivered_cells',
  'calls.mgd_perturbation_trials',
] as const;

/** 首页只放六个关键节点；完整时间线在 /milestones。 */
const KEY_TIMELINE_IDS = [
  'tl-online-submission',
  'tl-deadline',
  'tl-department-selection',
  'tl-midterm',
  'tl-submit-a1',
  'tl-close-final',
] as const;

const CATEGORY_KEYS = {
  application: 'milestones.category.application',
  research: 'milestones.category.research',
  submission: 'milestones.category.submission',
  milestone: 'milestones.category.milestone',
  publication: 'milestones.category.publication',
} as const;

/**
 * H1 里的「分母」是全站核心词（V-5）：包成不可断行的行内块，避免 1440/1024 下
 * 被拆成「它的分」/「母还站得住吗？」。只加排版壳，标题文本与语义不变。
 */
function renderHeroTitle(title: string): React.ReactNode {
  const term = '分母';
  const index = title.indexOf(term);
  if (index === -1) {
    return title;
  }

  return (
    <>
      {title.slice(0, index)}
      <span className="whitespace-nowrap">{term}</span>
      {title.slice(index + term.length)}
    </>
  );
}

/**
 * formatClaim 把「数字 + 单位」拼成一句；版式上数字要等宽、单位要降一档，
 * 所以这里把同一份口径拆成两段。数字仍然只从 formatClaim 来，不写任何字面量。
 */
function splitClaim(id: ClaimId, locale: Locale): { value: string; unit: string } {
  const unit = getClaim(id, locale).unitLabel[locale];
  const full = formatClaim(id, locale);

  if (unit.length === 0) {
    return { value: full, unit: '' };
  }

  return {
    value: full.endsWith(unit) ? full.slice(0, full.length - unit.length).trimEnd() : full,
    unit,
  };
}

/** 图上关键量：每条都取自带口径的 claim，不在纸上写死。 */
function figureMetrics(figure: Figure, locale: Locale): { label: string; value: string }[] {
  return figure.relatedClaims.slice(0, 2).map((id) => {
    const claimId = id as ClaimId;
    return { label: getClaim(claimId, locale).label[locale], value: formatClaim(claimId, locale) };
  });
}

export async function generateMetadata(): Promise<Metadata> {
  const [site, t, locale] = await Promise.all([getSite(), getServerDictionary(), getLocale()]);
  const title = t['home.hero.title'];

  return {
    title,
    description: site.description[locale],
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      url: '/',
      title,
      description: site.description[locale],
      images: [
        ogImagePath({
          title,
          subtitle: site.description[locale],
          kicker: 'CSITP2027',
          locale,
        }),
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: site.description[locale],
    },
    alternates: { canonical: '/' },
  };
}

export default async function HomePage(): Promise<React.ReactElement> {
  const [site, locale, t, reversals, figures, timeline] = await Promise.all([
    getSite(),
    getLocale(),
    getServerDictionary(),
    getReversals(),
    getFigures(),
    getTimeline(),
  ]);

  const copy = getHomeCopy(locale);
  /** 短标签（两三个字、只在这一页用）就地取词，避免给 homeCopy 灌一堆碎片。 */
  const pick = (zh: string, en: string): string => (locale === 'en' ? en : zh);

  const folios = getFolios();
  const home = folios[0];
  const wall = pickFigures(figures);
  const keyTimeline = KEY_TIMELINE_IDS.map((id) => timeline.find((item) => item.id === id)).filter(
    (item): item is NonNullable<typeof item> => item !== undefined,
  );

  const homeStats = STAT_IDS.map((id, index) => ({
    id,
    ...splitClaim(id, locale),
    label: copy.stats.labels[index] ?? '',
    note: copy.stats.notes[index] ?? '',
  }));

  /**
   * 分母透视的五个口径：**在服务端**把中英文案与格式化数字算好，再当纯数据传给客户端组件。
   *
   * 为什么不在组件里直接 `getClaim`：`lib/claims` 会把 148 KB 的 `content/claims.json`
   * 与 zod 校验器一起打进浏览器。`DenominatorLens` 是客户端组件，一旦 import 这条链，
   * 首页首屏就要多下载 123.6 KB（实测占首屏 JS 的 29%）。这里传下去的是可序列化的
   * 字符串/数字数组，RSC 边界不涉及函数，也不会把 claims 库带进 client bundle。
   */
  const denominatorEntries = DENOMINATOR_IDS.map((id) => {
    const claim = getClaim(id, locale);

    return {
      id,
      display: formatClaim(id, locale),
      label: claim.label[locale],
      context: claim.context[locale],
      forbidden: claim.forbidden,
      source: claim.source,
      numeric: typeof claim.value === 'number' ? claim.value : 0,
    };
  });

  const denominatorLabels = {
    scale: pick('五个调用口径的刻度尺', 'Scale of five call-count scopes'),
    scope: pick('当前刻度的精确含义', 'Exact meaning of this tick'),
    forbiddenPrefix: pick('禁写：', 'Forbidden: '),
    sourceLabel: pick('出处：', 'Source: '),
    // 关键词本身是中文原文：英文页要标 lang，中文页不需要。
    forbiddenLang: locale === 'en' ? ('zh-CN' as const) : null,
  };

  const toCard = (folio: (typeof folios)[number]) => ({
    no: folio.no,
    title: folio.title[locale],
    summary: folio.question[locale],
    audience: folio.audience[locale],
    minutes: folio.minutes[locale],
    href: folio.href,
    // 卷号量词必须随语言走：IndexCard 是 client 组件，拿不到服务端字典。
    volumeLabel: t['folio.volume'],
  });

  const pathGroups: PathGroup[] = (
    [
      { id: 'conclusion', label: t['home.paths.conclusion'], desc: t['home.paths.conclusion.desc'] },
      { id: 'evidence', label: t['home.paths.evidence'], desc: t['home.paths.evidence.desc'] },
      { id: 'verify', label: t['home.paths.verify'], desc: t['home.paths.verify.desc'] },
      { id: 'progress', label: t['home.paths.progress'], desc: t['home.paths.progress.desc'] },
    ] as const
  ).map((group) => ({
    id: group.id,
    label: group.label,
    description: group.desc,
    items: folios
      .filter((folio) => folio.href !== '/' && folio.paths.includes(group.id as FolioPathId))
      .map(toCard),
  }));

  pathGroups.push({
    id: 'all',
    label: t['home.paths.all'],
    description: t['home.paths.all.desc'],
    items: folios.filter((folio) => folio.href !== '/').map(toCard),
  });

  const toc = [
    { id: 'index', label: t['home.index.title'] },
    { id: 'denominator', label: t['home.denominator.title'] },
    { id: 'reversals', label: t['reversals.title'] },
    { id: 'negative', label: t['home.negative.title'] },
    { id: 'lines', label: t['home.lines.title'] },
    { id: 'milestones', label: t['milestones.title'] },
    { id: 'figures', label: t['figures.title'] },
    { id: 'ecosystem', label: t['home.ecosystem.title'] },
  ];

  const aside = (
    <Marginalia title={t['seal.howToRead']}>
      <MarginalNote term={pick('入口', 'Entry')}>
        <OnboardingTrigger />
      </MarginalNote>
      <MarginalNote term={t['common.scope']}>
        {locale === 'en' ? (
          <>
            Key numbers are emitted by <code className="label-num">lib/claims</code>{' '}
            together with its scope and its forbidden uses.
          </>
        ) : (
          <>
            关键数字经 <code className="label-num">lib/claims</code>{' '}
            输出，并带着它的口径与禁止用法。
          </>
        )}
      </MarginalNote>
      <MarginalNote term={pick('当前状态', 'Status')}>{site.project.status[locale]}</MarginalNote>
    </Marginalia>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={home?.no} folioTitle={home?.title[locale]}>
      {/* 首屏：左文右灯箱。三件事按顺序答：这是什么 / 怎么读 / 下一步点哪里。 */}
      <section className="flex flex-col gap-8 pt-8 pb-10 lg:pt-12">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="flex flex-col gap-5 lg:col-span-6">
            <p className="flex items-center gap-3 eyebrow text-brand">
              <span className="label-num text-fg-subtle">
                {pick('卷', 'Vol.')} {home?.no}
              </span>
              <span aria-hidden="true" className="h-px w-8 bg-rule" />
              {home?.title[locale]}
            </p>

            <h1 className="font-serif text-4xl leading-[1.25] font-bold text-fg">
              {renderHeroTitle(t['home.hero.title'])}
            </h1>

            {/* 怎么读：12 卷组织方式。原来只藏在右栏边注里，现在早于正文出现。 */}
            <p className="flex max-w-xl items-start gap-2.5 text-sm leading-relaxed text-fg-muted">
              <span aria-hidden="true" className="mt-[0.6em] h-px w-4 shrink-0 bg-rule" />
              {copy.hero.readingGuide}
            </p>

            {/* 这是什么：项目性质 / 研究对象 / 产出是什么，一句说清。 */}
            <p className="max-w-xl text-lg leading-relaxed text-fg">{copy.hero.positioning}</p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button asChild size="lg">
                <Link href="/research">
                  {t['home.hero.cta.research']}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="secondary" size="lg">
                <Link href="/reversals">{t['home.hero.cta.reversals']}</Link>
              </Button>
              <Link
                href="/verify"
                className="tick-hover inline-flex items-center gap-1.5 text-sm font-medium text-brand"
              >
                {t['home.hero.cta.verify']}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            {/* 三句话结论：不点开也能读到，点了能收起。 */}
            <details className="group max-w-xl border-t border-line pt-4" open>
              <summary className="flex cursor-pointer list-none items-center gap-2 eyebrow text-fg-subtle transition-colors duration-fast hover:text-brand [&::-webkit-details-marker]:hidden">
                <span aria-hidden="true" className="label-num text-brand group-open:hidden">
                  {pick('＋', '+')}
                </span>
                <span aria-hidden="true" className="label-num hidden text-brand group-open:inline">
                  {pick('－', '−')}
                </span>
                {copy.hero.summaryTitle}
              </summary>
              <dl className="mt-3 flex flex-col gap-2.5">
                {copy.hero.summary.map((line) => (
                  <div key={line.term} className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
                    <dt className="eyebrow shrink-0 text-fg-subtle sm:w-24 sm:pt-px">{line.term}</dt>
                    <dd className="text-sm leading-relaxed text-fg-muted">{line.text}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </div>

          <div className="lg:col-span-6">
            <HeroLightbox />
          </div>
        </div>

        {/* 大字数据行：数字直接排在版面上，不装进卡片。
            三列都 items-start + 数字行固定最小高度，副注起点才对得齐。 */}
        <dl className="grid items-start gap-x-6 gap-y-5 border-t border-line pt-6 sm:grid-cols-3">
          {homeStats.map((stat) => (
            <div key={stat.id} className="flex min-w-0 flex-col gap-1.5">
              <dt className="eyebrow text-fg-subtle">{stat.label}</dt>
              {/* 口径说明必须落在 dd 里：<dl> 只允许直接出现 dt/dd/div，
                  把 <p> 放进这个 div 会让 axe 判 definition-list 违规。 */}
              <dd className="flex min-h-[3.5rem] flex-wrap items-baseline gap-x-1.5 text-fg">
                <span className="label-num text-3xl leading-none whitespace-nowrap">{stat.value}</span>
                {stat.unit === '' ? null : (
                  <span className="text-base text-fg-muted">{stat.unit}</span>
                )}
                <span className="w-full text-xs leading-relaxed text-fg-muted">{stat.note}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* 01 索引 */}
      <Section
        id="index"
        index="01"
        tier="lg"
        eyebrow={t['home.index.title']}
        title={copy.sections.index.title}
        description={copy.sections.index.description}
      >
        <PathFinder question={t['home.paths.question']} groups={pathGroups} />
      </Section>

      {/* 02 分母 */}
      <Section
        id="denominator"
        index="02"
        tier="md"
        eyebrow={t['home.denominator.title']}
        title={copy.sections.denominator.title}
        description={copy.sections.denominator.description}
      >
        <DenominatorLens entries={denominatorEntries} labels={denominatorLabels} />
      </Section>

      {/* 03 四个反转 */}
      <Section
        id="reversals"
        index="03"
        tier="lg"
        eyebrow={t['reversals.title']}
        title={copy.sections.reversals.title}
        description={copy.sections.reversals.description}
      >
        <div className="grid gap-6 lg:grid-cols-2">
          {reversals.map((reversal) => (
            <CompareFilm
              key={reversal.id}
              code={reversal.code}
              title={reversal.title[locale]}
              naive={reversal.naiveConclusion[locale]}
              audited={reversal.auditedConclusion[locale]}
              scope={reversal.scope[locale]}
              evidence={reversal.evidence.map((item) => ({
                label: item.label[locale],
                value: pickLocalized(item.value, locale) ?? '',
                unit: item.unit[locale].length > 0 ? item.unit[locale] : undefined,
              }))}
              labels={{
                naive: t['reversals.naive'],
                audited: t['reversals.audited'],
                scope: t['reversals.scope'],
                evidence: t['reversals.evidence'],
                drag: t['reversals.drag'],
              }}
            />
          ))}
        </div>
        <div className="mt-8">
          <Link href="/reversals" className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand">
            {t['home.hero.cta.reversals']}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </Section>

      {/* 04 阴性结果 */}
      <Section
        id="negative"
        index="04"
        tier="md"
        eyebrow={copy.sections.negative.eyebrow}
        title={t['home.negative.title']}
        description={copy.sections.negative.description}
      >
        <NegativePlate title={copy.sections.negative.plateTitle} stamp={pick('按原样公开', 'Published as-is')}>
          <ul className="flex flex-col gap-3">
            <li className="flex flex-col gap-1 border-t border-film-line pt-3">
              <span className="eyebrow text-film-fg-muted">{pick('选择性信任', 'Selective trust')}</span>
              <p className="text-sm leading-relaxed text-film-fg">{t['home.negative.selective']}</p>
            </li>
            <li className="flex flex-col gap-1 border-t border-film-line pt-3">
              <span className="eyebrow text-film-fg-muted">{pick('MGD 预注册', 'MGD pre-registration')}</span>
              <p className="text-sm leading-relaxed text-film-fg">{t['home.negative.mgd']}</p>
            </li>
          </ul>
          <div>
            <Link href="/compliance" className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand">
              {t['compliance.title']}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </NegativePlate>
      </Section>

      {/* 05 两条研究线 */}
      <Section
        id="lines"
        index="05"
        tier="md"
        eyebrow={t['home.lines.title']}
        title={copy.sections.lines.title}
        description={copy.sections.lines.description}
      >
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="flex flex-col gap-4 border-t border-line pt-6">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="brand">{pick('A 线', 'Line A')}</Badge>
              <h3 className="font-serif text-xl font-bold text-fg">{t['home.lines.a.title']}</h3>
            </div>
            <p className="text-sm leading-relaxed text-fg-muted">{t['home.lines.a.desc']}</p>
            <dl className="grid grid-cols-3 gap-4 border-t border-line pt-4">
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-fg-subtle">{pick('主矩阵交付 cell', 'Main-matrix cells')}</dt>
                <dd className="label-num text-base text-fg">{formatClaim('calls.six_model_matrix', locale)}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-fg-subtle">{pick('检查点', 'Checkpoints')}</dt>
                <dd className="label-num text-base text-fg">{formatClaim('model.checkpoints', locale)}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-fg-subtle">{pick('受反转影响模型', 'Models hit by R1')}</dt>
                <dd className="label-num text-base text-fg">{formatClaim('reversal.r1_models_blind', locale)}</dd>
              </div>
            </dl>
            <Link href="/research/a-line" className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand">
              {pick('深入 A 线', 'Go deeper into line A')}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex flex-col gap-4 border-t border-line pt-6">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="accent">{pick('B 线', 'Line B')}</Badge>
              <Stamp label={pick('阴性结果', 'Negative')} tone="negative" />
              <h3 className="font-serif text-xl font-bold text-fg">{t['home.lines.b.title']}</h3>
            </div>
            <p className="text-sm leading-relaxed text-fg-muted">{t['home.lines.b.desc']}</p>
            <dl className="grid grid-cols-3 gap-4 border-t border-line pt-4">
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-fg-subtle">{pick('独立训练', 'Independent runs')}</dt>
                <dd className="label-num text-base text-fg">{formatClaim('mgd.independent_runs', locale)}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-fg-subtle">{pick('受控扰动试验', 'Perturbation trials')}</dt>
                <dd className="label-num text-base text-fg">
                  {formatClaim('calls.mgd_perturbation_trials', locale)}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-fg-subtle">{pick('预注册判据', 'Pre-registered criteria')}</dt>
                <dd className="label-num text-base text-fg">C1 FAIL / C2 PASS / C3 FAIL</dd>
              </div>
            </dl>
            <Link href="/research/b-line" className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand">
              {pick('深入 B 线', 'Go deeper into line B')}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Section>

      {/* 06 里程碑 */}
      <Section
        id="milestones"
        index="06"
        tier="md"
        eyebrow={t['milestones.title']}
        title={copy.sections.milestones.title}
        description={copy.sections.milestones.description}
      >
        <FilmStrip
          items={keyTimeline.map((item) => ({
            id: item.id,
            date: item.date,
            title: item.title[locale],
            description: item.description[locale],
            status: item.status,
            category: t[CATEGORY_KEYS[item.category]],
            highlight: item.highlight,
          }))}
          labels={{
            done: t['milestones.status.done'],
            active: t['milestones.status.active'],
            planned: t['milestones.status.planned'],
            prev: t['common.prev'],
            next: t['common.next'],
          }}
        />
        <div className="mt-6">
          <Link href="/milestones" className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand">
            {pick('查看完整时间线', 'See the full timeline')}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </Section>

      {/* 07 图表 */}
      <Section
        id="figures"
        index="07"
        tier="md"
        eyebrow={t['figures.title']}
        title={copy.sections.figures.title}
        description={copy.sections.figures.description(wall.length, figures.length)}
      >
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {wall.map((figure) => (
            <FigureCard
              key={figure.id}
              src={figure.src}
              alt={figure.alt[locale]}
              title={figure.title[locale]}
              caption={figure.caption[locale]}
              source={pickLocalized(figure.source, locale)}
              pdfHref={figure.pdf}
              metrics={figureMetrics(figure, locale)}
            />
          ))}
        </div>
        <div className="mt-6">
          <Link href="/figures" className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand">
            {pick('查看全部图表', 'Browse all figures')}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </Section>

      {/* 08 生态入口 */}
      <Section
        id="ecosystem"
        index="08"
        tier="md"
        eyebrow={t['home.ecosystem.title']}
        title={copy.sections.ecosystem.title}
        description={copy.sections.ecosystem.description}
      >
        <div className="grid gap-8 sm:grid-cols-3">
          {[
            { ...copy.sections.ecosystem.cards[0], title: t['home.ecosystem.pulse'], href: '/pulse' },
            { ...copy.sections.ecosystem.cards[1], title: t['home.ecosystem.guestbook'], href: '/guestbook' },
            { ...copy.sections.ecosystem.cards[2], title: t['home.ecosystem.verify'], href: '/verify' },
          ].map((card) => (
            <div key={card.href} className="flex flex-col gap-2 border-t border-line pt-4">
              <span className="eyebrow text-fg-subtle">{card.term}</span>
              <h3 className="font-serif text-lg font-semibold text-fg">{card.title}</h3>
              <p className="text-sm leading-relaxed text-fg-muted">{card.description}</p>
              <Link
                href={card.href}
                className="tick-hover mt-auto inline-flex items-center gap-2 text-sm font-medium text-brand"
              >
                {card.link}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>
      </Section>

      {/* 收口：口径与声明 */}
      <section className="section-lg">
        <div className="surface-paper grain flex flex-col gap-5 p-8">
          <div className="flex flex-wrap items-center gap-3">
            <Stamp label={pick('引用前必读', 'Read before citing')} tone="info" />
            <h2 className="font-serif text-2xl font-bold text-fg">{copy.closing.title}</h2>
          </div>
          <p className="max-w-2xl text-base leading-relaxed text-fg-muted">{copy.closing.body}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link href="/compliance">{t['compliance.title']}</Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="/artifacts">{t['artifacts.title']}</Link>
            </Button>
          </div>
          <p className="border-t border-line pt-4 text-xs leading-relaxed text-fg-subtle">
            {copy.closing.footnote}
          </p>
        </div>
      </section>
    </FolioLayout>
  );
}
