import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Section } from '@/components/layout/Section';
import {
  CompareFilm,
  FilmStrip,
  FolioLayout,
  HeroLightbox,
  Marginalia,
  MarginalNote,
  NegativePlate,
  OnboardingTrigger,
  PathFinder,
  Stamp,
  type PathGroup,
} from '@/components/dossier';
import { FigureCard } from '@/components/sections/FigureCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getFigures, getReversals, getSite, getTimeline, type Figure } from '@/lib/content';
import { getFolios, type FolioPathId } from '@/lib/folio';
import { formatClaim } from '@/lib/claims';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { DenominatorLens } from './_components/DenominatorLens';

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

export async function generateMetadata(): Promise<Metadata> {
  const [site, t] = await Promise.all([getSite(), getServerDictionary()]);
  const title = t['home.hero.title'];

  return {
    title,
    description: site.description.zh,
    openGraph: {
      title,
      description: site.description.zh,
      images: [
        `/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(site.description.zh)}&kicker=${encodeURIComponent('CSITP2027')}`,
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: site.description.zh,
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

  const folios = getFolios();
  const home = folios[0];
  const wall = pickFigures(figures);
  const keyTimeline = KEY_TIMELINE_IDS.map((id) => timeline.find((item) => item.id === id)).filter(
    (item): item is NonNullable<typeof item> => item !== undefined,
  );

  const toCard = (folio: (typeof folios)[number]) => ({
    no: folio.no,
    title: folio.title[locale],
    summary: folio.question[locale],
    audience: folio.audience[locale],
    minutes: folio.minutes[locale],
    href: folio.href,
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
    <Marginalia title="怎么读这一卷">
      <MarginalNote term="入口">
        <OnboardingTrigger />
      </MarginalNote>
      <MarginalNote term="独立性">12 卷各自独立，不是一条连续的长文。</MarginalNote>
      <MarginalNote term="口径">
        页面上每个数字都经 <code className="label-num">lib/claims</code> 输出，并带着它的口径与禁止用法。
      </MarginalNote>
      <MarginalNote term="当前状态">{site.project.status.zh}</MarginalNote>
    </Marginalia>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={home?.no} folioTitle={home?.title[locale]}>
      {/* 首屏：左文右灯箱 */}
      <section className="flex flex-col gap-8 pt-8 pb-10 lg:pt-12">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="flex flex-col gap-6 lg:col-span-6">
            <p className="flex items-center gap-3 eyebrow text-brand">
              <span className="label-num text-fg-subtle">卷 00</span>
              <span aria-hidden="true" className="h-px w-8 bg-rule" />
              {home?.title[locale]}
            </p>
            <h1 className="font-serif text-4xl leading-[1.25] font-bold text-fg">
              {t['home.hero.title']}
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-fg-muted">{site.description.zh}</p>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="/research">
                  {t['home.hero.cta.research']}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="secondary" size="lg">
                <Link href="/reversals">{t['home.hero.cta.reversals']}</Link>
              </Button>
            </div>
          </div>
          <div className="lg:col-span-6">
            <HeroLightbox />
          </div>
        </div>

        {/* 大字数据行：数字直接排在版面上，不装进卡片 */}
        <dl className="grid gap-6 border-t border-line pt-6 sm:grid-cols-3">
          <div className="flex flex-col gap-1">
            <dt className="eyebrow text-fg-subtle">六模型主矩阵交付 cell</dt>
            <dd className="font-serif text-3xl font-bold text-fg tabular">
              {formatClaim('calls.six_model_matrix', locale)}
            </dd>
            <p className="text-xs leading-relaxed text-fg-muted">口径：不含仅做报告生成的第七模型</p>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="eyebrow text-fg-subtle">全臂交付唯一 cell</dt>
            <dd className="font-serif text-3xl font-bold text-fg tabular">
              {formatClaim('calls.delivered_cells', locale)}
            </dd>
            <p className="text-xs leading-relaxed text-fg-muted">交付单元数，不是调用次数</p>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="eyebrow text-fg-subtle">MGD 受控扰动试验</dt>
            <dd className="font-serif text-3xl font-bold text-fg tabular">
              {formatClaim('calls.mgd_perturbation_trials', locale)}
            </dd>
            <p className="text-xs leading-relaxed text-fg-muted">17 类扰动施加于真值掩膜</p>
          </div>
        </dl>
      </section>

      {/* 01 索引 */}
      <Section id="index" index="01" tier="lg" eyebrow={t['home.index.title']} title={t['home.paths.question']} description={t['home.index.note']}>
        <PathFinder question={t['home.paths.question']} groups={pathGroups} />
      </Section>

      {/* 02 分母 */}
      <Section
        id="denominator"
        index="02"
        tier="md"
        eyebrow={t['home.denominator.title']}
        title="分母不同，结论不同"
        description="同一个研究、同一批模型，换一个口径，调用量可以差出一个量级。拖动游标读每个刻度的精确含义与禁止用法——这就是为什么数字不能脱离口径被引用。"
      >
        <DenominatorLens ids={DENOMINATOR_IDS} locale={locale} />
      </Section>

      {/* 03 四个反转 */}
      <Section
        id="reversals"
        index="03"
        tier="lg"
        eyebrow={t['reversals.title']}
        title="读者会得出的结论，与检查之后的结论"
        description="每条反转都标明验证范围：两项全六模型验证，两项部分检查点验证。拖动中间那条线，把两张片子并排看。"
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
                value: item.value,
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
      <Section id="negative" index="04" tier="md" eyebrow={t['compliance.negative.title']} title={t['home.negative.title']} description={t['home.negative.desc']}>
        <NegativePlate title={t['compliance.negative.title']} stamp="按原样公开">
          <ul className="flex flex-col gap-3">
            <li className="flex flex-col gap-1 border-t border-film-line pt-3">
              <span className="eyebrow text-film-fg-muted">选择性信任</span>
              <p className="text-sm leading-relaxed text-film-fg">{t['home.negative.selective']}</p>
            </li>
            <li className="flex flex-col gap-1 border-t border-film-line pt-3">
              <span className="eyebrow text-film-fg-muted">MGD 预注册</span>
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
        title="一条检验可识别性，一条检验决策对齐"
        description="两条线共用同一套方法论：先声明前置条件，再做可证伪的检验，最后才谈结论。B 线的结论是阴性的，按原样公开。"
      >
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="flex flex-col gap-4 border-t border-line pt-6">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="brand">A 线</Badge>
              <h3 className="font-serif text-xl font-bold text-fg">{t['home.lines.a.title']}</h3>
            </div>
            <p className="text-sm leading-relaxed text-fg-muted">{t['home.lines.a.desc']}</p>
            <dl className="grid grid-cols-3 gap-4 border-t border-line pt-4">
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-fg-subtle">主矩阵交付 cell</dt>
                <dd className="label-num text-base text-fg">{formatClaim('calls.six_model_matrix', locale)}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-fg-subtle">检查点</dt>
                <dd className="label-num text-base text-fg">{formatClaim('model.checkpoints', locale)}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-fg-subtle">受反转影响模型</dt>
                <dd className="label-num text-base text-fg">{formatClaim('reversal.r1_models_blind', locale)}</dd>
              </div>
            </dl>
            <Link href="/research/a-line" className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand">
              深入 A 线
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex flex-col gap-4 border-t border-line pt-6">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="accent">B 线</Badge>
              <Stamp label="阴性结果" tone="negative" />
              <h3 className="font-serif text-xl font-bold text-fg">{t['home.lines.b.title']}</h3>
            </div>
            <p className="text-sm leading-relaxed text-fg-muted">{t['home.lines.b.desc']}</p>
            <dl className="grid grid-cols-3 gap-4 border-t border-line pt-4">
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-fg-subtle">独立训练</dt>
                <dd className="label-num text-base text-fg">{formatClaim('mgd.independent_runs', locale)}</dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-fg-subtle">受控扰动试验</dt>
                <dd className="label-num text-base text-fg">
                  {formatClaim('calls.mgd_perturbation_trials', locale)}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-fg-subtle">预注册判据</dt>
                <dd className="label-num text-base text-fg">C1 FAIL / C2 PASS / C3 FAIL</dd>
              </div>
            </dl>
            <Link href="/research/b-line" className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand">
              深入 B 线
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
        title="从申报到结题的完整时间线"
        description="这里只列关键节点。完整时间线含投稿排期与两条结题路径。"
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
            查看完整时间线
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
        title="图表给结论，数据表给可复算的原始量"
        description={`这里只放支撑首页几个论点的 ${String(wall.length)} 张图。完整图表库共 ${String(figures.length)} 张。`}
      >
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {wall.map((figure) => (
            <FigureCard
              key={figure.id}
              src={figure.src}
              alt={figure.alt[locale]}
              title={figure.title[locale]}
              caption={figure.caption[locale]}
              source={figure.source}
              pdfHref={figure.pdf}
            />
          ))}
        </div>
        <div className="mt-6">
          <Link href="/figures" className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand">
            查看全部图表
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
        title={t['home.ecosystem.desc']}
        description="三处都可以直接参与：数据流在动、留言在增、校验在跑。"
      >
        <div className="grid gap-8 sm:grid-cols-3">
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <span className="eyebrow text-fg-subtle">实时</span>
            <h3 className="font-serif text-lg font-semibold text-fg">{t['home.ecosystem.pulse']}</h3>
            <p className="text-sm leading-relaxed text-fg-muted">当前在线、实时事件、里程碑进度与实验脉冲。</p>
            <Link href="/pulse" className="tick-hover mt-auto inline-flex items-center gap-2 text-sm font-medium text-brand">
              打开脉搏
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <span className="eyebrow text-fg-subtle">互动</span>
            <h3 className="font-serif text-lg font-semibold text-fg">{t['home.ecosystem.guestbook']}</h3>
            <p className="text-sm leading-relaxed text-fg-muted">写下你的看法。所有留言先进入待审核队列，通过后公开。</p>
            <Link href="/guestbook" className="tick-hover mt-auto inline-flex items-center gap-2 text-sm font-medium text-brand">
              打开留言板
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <span className="eyebrow text-fg-subtle">可参与</span>
            <h3 className="font-serif text-lg font-semibold text-fg">{t['home.ecosystem.verify']}</h3>
            <p className="text-sm leading-relaxed text-fg-muted">在浏览器里算 SHA-256，与公开清单逐行比对。不上传任何文件。</p>
            <Link href="/verify" className="tick-hover mt-auto inline-flex items-center gap-2 text-sm font-medium text-brand">
              {t['home.hero.cta.verify']}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Section>

      {/* 收口：口径与声明 */}
      <section className="section-lg">
        <div className="surface-paper grain flex flex-col gap-5 p-8">
          <div className="flex flex-wrap items-center gap-3">
            <Stamp label="引用前必读" tone="info" />
            <h2 className="font-serif text-2xl font-bold text-fg">先看我们能说什么、不能说什么</h2>
          </div>
          <p className="max-w-2xl text-base leading-relaxed text-fg-muted">
            三篇论文尚未投稿、尚无平台编号；两处结论是阴性的，按原样公开。口径声明页写清楚每一条的依据与替代说法，工件页给出可逐文件校验的清单。
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild size="lg">
              <Link href="/compliance">{t['compliance.title']}</Link>
            </Button>
            <Button asChild variant="secondary" size="lg">
              <Link href="/artifacts">{t['artifacts.title']}</Link>
            </Button>
          </div>
          <p className="border-t border-line pt-4 text-xs leading-relaxed text-fg-subtle">
            本项目定位是临床转化前的评测可信性门槛，不涉及准入与临床结局。
          </p>
        </div>
      </section>

    </FolioLayout>
  );
}
