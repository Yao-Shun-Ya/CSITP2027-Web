import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ContractGlyph, LedgerGlyph, ReversalGlyph, SegmentGlyph } from '@/components/art/glyphs';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { DossierCover, FolioLayout, Marginalia, MarginalNote, Stamp } from '@/components/dossier';
import { PreconditionGrid } from '@/components/sections/PreconditionGrid';
import { Badge } from '@/components/ui/badge';
import { DataTable } from '@/components/viz/DataTable';
import { Waterfall } from '@/components/viz/Waterfall';
import type { VizTone } from '@/components/viz/shared';
import { getReversals } from '@/lib/content';
import { formatClaim, getClaim } from '@/lib/claims';
import { getFolioByHref } from '@/lib/folio';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';

const REVERSAL_TONES: readonly VizTone[] = ['brand', 'accent', 'warn', 'danger'];

/** 链条三段：规范 → 工具 → 应用。箭头自绘，用 currentColor 跟随上下文色。 */
const CHAIN = [
  {
    key: 'spec',
    glyph: ContractGlyph,
    title: '规范 · 评测契约',
    body: '先声明前置条件：响应性、零模型、操作点、契约覆盖。判据写在训练前，代码里硬编码，结果出来之后不改。',
  },
  {
    key: 'tool',
    glyph: LedgerGlyph,
    title: '工具 · CPU-only 审计',
    body: '冻结预测文件、逐文件校验和、分母普查与故障注入。审计工具不需要 GPU，第三方可以在自己的机器上复跑。',
  },
  {
    key: 'apply',
    glyph: SegmentGlyph,
    title: '应用 · 决策对齐训练',
    body: '把分割指标与临床分级正确性解耦，用受控误差注入与预注册判据检验干预是否真的改变了决策。',
  },
] as const;

/** 调用台账递进：每一级都同时给累计值与增量，只给其中一个就会读错。 */
const LEDGER_STEPS = [
  { id: 'calls.six_model_matrix', deltaFrom: 'calls.six_model_matrix' },
  { id: 'calls.six_plus_seventh', deltaFrom: 'calls.llava_med_seventh' },
  { id: 'calls.stage41_census', deltaFrom: 'calls.second_inference' },
  { id: 'calls.delivered_cells', deltaFrom: 'calls.delivered_cells' },
  { id: 'calls.known_requests_lower_bound', deltaFrom: 'calls.known_requests_lower_bound' },
] as const;

/**
 * 方法论对照表：左列是自报里常见的写法，中列是把它变成可证伪检验需要补什么，
 * 右列是本项目的实际做法。三列都不含数字，避免在方法论页面制造新的口径负担。
 */
const METHOD_ROWS: readonly { topic: string; selfReport: string; falsifiable: string; ours: string }[] = [
  {
    topic: '图像依赖度',
    selfReport: '空白对照下回复几乎相同，模型不看图',
    falsifiable: '先确认模型在真实图像上是否产生可变输出，再谈依赖度',
    ours: '先测响应性：答案空间没有变化空间时，依赖度不可识别而非为零',
  },
  {
    topic: '零模型',
    selfReport: '空白对照与真实图像的差距越大，grounding 越强',
    falsifiable: '零模型必须与被测条件在同一度量空间里',
    ours: '用 real-vs-real 对照做零模型，差值由拒答模板产生时与图像证据无关',
  },
  {
    topic: '鲁棒性',
    selfReport: '退化下召回提升，模型更鲁棒',
    falsifiable: '召回与操作点必须一起报',
    ours: '同格同时报阳性判读率、精确率与假阳性绝对计数',
  },
  {
    topic: '量化效应',
    selfReport: '切到 4-bit 后指标变化，量化损害了能力',
    falsifiable: '跨精度比较前必须声明答案契约与输出模式',
    ours: '同一次切换里推理通道率同时跳变，对照模型两精度均为零，故为模式切换',
  },
  {
    topic: '选择性预测',
    selfReport: '加入风险信号后覆盖率提升，可用于自动判读',
    falsifiable: '在预声明的风险预算下报告实际覆盖率',
    ours: '按 5% 风险预算报告覆盖率上界，结论为未通过验证，按阴性结果公开',
  },
  {
    topic: '指标与决策',
    selfReport: 'Dice 更高，临床分级更准',
    falsifiable: '分割指标与决策指标的相关性必须实测',
    ours: '实测跨 run 相关性，并报告单标量通道的 QWK 信息上限',
  },
  {
    topic: '预注册',
    selfReport: '训练后按结果调整判据',
    falsifiable: '判据在训练前声明并硬编码',
    ours: 'MGD 篇做了判据层面预注册；主论文为非预注册的描述性分析',
  },
  {
    topic: '验证范围',
    selfReport: '四个反转全部复制',
    falsifiable: '按检查点逐项标注覆盖范围',
    ours: '两项全六模型验证，两项部分检查点验证',
  },
];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerDictionary();
  const title = t['research.title'];
  const description = '用可证伪的检验替代不可证伪的自报：先声明前置条件，再做可证伪的检验，最后才谈结论。';

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [
        `/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}&kicker=${encodeURIComponent('研究')}`,
      ],
    },
    twitter: { card: 'summary_large_image', title, description },
    alternates: { canonical: '/research' },
  };
}

export default async function ResearchOverviewPage(): Promise<React.ReactElement> {
  const [locale, t, reversals] = await Promise.all([getLocale(), getServerDictionary(), getReversals()]);
  const folio = getFolioByHref('/research');

  const ledger = LEDGER_STEPS.map((step) => {
    const claim = getClaim(step.id, locale);
    const delta = getClaim(step.deltaFrom, locale);

    return {
      label: claim.label[locale],
      value: typeof claim.value === 'number' ? claim.value : 0,
      delta: step.id === step.deltaFrom ? undefined : typeof delta.value === 'number' ? delta.value : undefined,
      note: claim.context[locale],
    };
  });

  const toc = [
    { id: 'chain', label: t['research.chain.title'] },
    { id: 'preconditions', label: t['research.preconditions.title'] },
    { id: 'lines', label: t['home.lines.title'] },
    { id: 'ledger', label: t['research.ledger.title'] },
    { id: 'methodology', label: '方法论对照' },
  ];

  const aside = (
    <Marginalia title="边注">
      <MarginalNote term="链条">规范决定什么算证据，工具让证据可复算，应用把证据用到决策上。</MarginalNote>
      <MarginalNote term="口径">交付单元数、调用次数与请求数是三件事，台账里不可并列。</MarginalNote>
      <MarginalNote term="验证范围">两项全六模型验证，两项部分检查点验证。</MarginalNote>
      <MarginalNote term="子卷">
        <span className="flex flex-col gap-1">
          <Link href="/research/a-line" className="tick-hover text-brand">
            A 线深潜
          </Link>
          <Link href="/research/b-line" className="tick-hover text-brand">
            B 线深潜
          </Link>
        </span>
      </MarginalNote>
    </Marginalia>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
      <div className="flex flex-col gap-2 pt-8">
        <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['research.title'] }]} />
        {folio === undefined ? null : <DossierCover folio={folio} />}
      </div>

      <Section
        id="chain"
        index="01"
        tier="lg"
        eyebrow={t['research.chain.title']}
        title="规范 → 工具 → 应用"
        description="三段是同一件事的三个面：规范决定什么算证据，工具让证据可被第三方复算，应用把证据用到决策上。缺任何一段，链条就断开。"
      >
        <ol className="grid gap-8 lg:grid-cols-3">
          {CHAIN.map((stage, index) => {
            const Glyph = stage.glyph;
            return (
              <li key={stage.key} className="flex flex-col gap-3 border-t border-line pt-5">
                <div className="flex items-center gap-2">
                  <span className="label-num text-fg-subtle">{String(index + 1).padStart(2, '0')}</span>
                  <Glyph className="size-4 text-brand" />
                </div>
                <h3 className="font-serif text-lg font-semibold text-fg">{stage.title}</h3>
                <p className="text-sm leading-relaxed text-fg-muted">{stage.body}</p>
              </li>
            );
          })}
        </ol>
      </Section>

      <Section
        id="preconditions"
        index="02"
        tier="lg"
        eyebrow={t['research.preconditions.title']}
        title="四项前置条件与「省略即反转」"
        description="每条下面给出省略该条件时读者会得出的那个结论——它看起来合理，但那是测量系统制造出来的，不是模型的属性。"
      >
        <PreconditionGrid
          items={reversals.map((reversal, index) => ({
            code: reversal.code,
            title: reversal.title[locale],
            description: reversal.precondition[locale],
            failureExample: reversal.naiveConclusion[locale],
            tone: REVERSAL_TONES[index % REVERSAL_TONES.length] ?? 'brand',
          }))}
        />
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <ReversalGlyph className="size-4 text-fg-subtle" />
          <p className="text-sm leading-relaxed text-fg-muted">
            四条反转的并排对照、证据与验证范围在「四个反转」卷里。
          </p>
          <Link href="/reversals" className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand">
            打开四个反转
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </Section>

      <Section
        id="lines"
        index="03"
        tier="md"
        eyebrow={t['home.lines.title']}
        title="两条研究线"
        description="A 线检验评测数字是否可识别，B 线检验分割指标能否对齐临床决策。两条线都会给出阴性或受限的结论。"
      >
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="flex flex-col gap-4 border-t border-line pt-6">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="brand">{t['research.lineA.title']}</Badge>
              <Badge variant="mono">{formatClaim('model.checkpoints', locale)}</Badge>
              <h3 className="font-serif text-xl font-bold text-fg">{t['home.lines.a.title']}</h3>
            </div>
            <p className="text-sm leading-relaxed text-fg-muted">{t['research.lineA.desc']}</p>
            <ul className="flex flex-col gap-2 text-sm text-fg-muted">
              <li className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                <span>主矩阵交付 cell</span>
                <span className="label-num text-fg">{formatClaim('calls.six_model_matrix', locale)}</span>
              </li>
              <li className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                <span>全臂交付唯一 cell</span>
                <span className="label-num text-fg">{formatClaim('calls.delivered_cells', locale)}</span>
              </li>
              <li className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                <span>跨模态图像</span>
                <span className="label-num text-fg">{formatClaim('data.crossmodal_images', locale)}</span>
              </li>
              <li className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                <span>几何 sweep</span>
                <span className="label-num text-fg">{formatClaim('calls.geometry_sweep', locale)}</span>
              </li>
              <li className="flex items-baseline justify-between gap-3">
                <span>受反转影响模型</span>
                <span className="label-num text-accent">{formatClaim('reversal.r1_models_blind', locale)}</span>
              </li>
            </ul>
            <Link href="/research/a-line" className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand">
              进入 A 线深潜
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex flex-col gap-4 border-t border-line pt-6">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="accent">{t['research.lineB.title']}</Badge>
              <Stamp label="阴性结果" tone="negative" />
              <h3 className="font-serif text-xl font-bold text-fg">{t['home.lines.b.title']}</h3>
            </div>
            <p className="text-sm leading-relaxed text-fg-muted">{t['research.lineB.desc']}</p>
            <ul className="flex flex-col gap-2 text-sm text-fg-muted">
              <li className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                <span>独立训练</span>
                <span className="label-num text-fg">{formatClaim('mgd.independent_runs', locale)}</span>
              </li>
              <li className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                <span>受控扰动试验</span>
                <span className="label-num text-fg">{formatClaim('calls.mgd_perturbation_trials', locale)}</span>
              </li>
              <li className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                <span>外部零样本病例</span>
                <span className="label-num text-fg">{formatClaim('data.camg_external_cases', locale)}</span>
              </li>
              <li className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                <span>图像级 QWK 上限</span>
                <span className="label-num text-fg">{formatClaim('mgd.qwk_ceiling_image', locale)}</span>
              </li>
              <li className="flex items-baseline justify-between gap-3">
                <span>C1 实测 ΔQWK</span>
                <span className="label-num text-accent">{formatClaim('prereg.c1_observed_delta_qwk', locale)}</span>
              </li>
            </ul>
            <Link href="/research/b-line" className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand">
              进入 B 线深潜
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </Section>

      <Section id="ledger" index="04" tier="md" eyebrow={t['research.ledger.title']} title="调用台账：逐级展开" description={t['research.ledger.hint']}>
        <Waterfall steps={ledger} unit="次" ariaLabel="调用台账递进" />
        <p className="mt-6 text-sm leading-relaxed text-fg-muted">
          这四级口径不可并列：交付单元数、调用次数与请求数是三件不同的事。台账里每一级都标了增量来源，混用两级就会把「做了多少」说错一个量级。
        </p>
      </Section>

      <Section
        id="methodology"
        index="05"
        tier="md"
        eyebrow="方法论对照"
        title="常见自报 vs 可证伪检验 vs 本项目做法"
        description="左列不是「错的写法」，而是「缺一步就不可检验的写法」。补上中列那一步，右列是本项目实际做了什么。"
      >
        <DataTable
          caption="方法论对照：八条最常被省略的前置条件"
          columns={[
            { key: 'topic', label: '主题' },
            { key: 'selfReport', label: '常见自报' },
            { key: 'falsifiable', label: '可证伪检验' },
            { key: 'ours', label: '本项目做法' },
          ]}
          rows={METHOD_ROWS.map((row) => ({ ...row }))}
        />
      </Section>
    </FolioLayout>
  );
}
