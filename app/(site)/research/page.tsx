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
import {
  DossierCover,
  FolioLayout,
  Marginalia,
  MarginalNote,
  Stamp,
} from '@/components/dossier';
import { PreconditionGrid } from '@/components/sections/PreconditionGrid';
import { Badge } from '@/components/ui/badge';
import { DataTable } from '@/components/viz/DataTable';
import { Waterfall } from '@/components/viz/Waterfall';
import type { VizTone } from '@/components/viz/shared';
import { getReversals } from '@/lib/content';
import { getClaim, type ClaimId } from '@/lib/claims';
import { getFolioByHref } from '@/lib/folio';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { ClaimNumber } from './_components/ClaimStat';
import { LeadChapter } from './_components/LeadChapter';
import { SectionIndex } from './_components/SectionIndex';
import { ThesisBand } from './_components/ThesisBand';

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

/** A 线四条读数：每条都对应一个 claim，页面里不出现数字字面量。 */
const LINE_A_ROWS = [
  { id: 'model.checkpoints', label: '主矩阵检查点' },
  { id: 'calls.six_model_matrix', label: '主矩阵交付调用' },
  { id: 'calls.delivered_cells', label: '全臂交付唯一 cell' },
  { id: 'reversal.r1_models_blind', label: '受反转影响模型' },
] as const;

/** B 线四条读数：末条是预注册判据的实测值，负数结论必须与它一起读。 */
const LINE_B_ROWS = [
  { id: 'mgd.independent_runs', label: '独立训练' },
  { id: 'calls.mgd_perturbation_trials', label: '受控扰动试验' },
  { id: 'data.camg_external_cases', label: '外部零样本病例' },
  { id: 'prereg.c1_observed_delta_qwk', label: 'C1 实测 ΔQWK' },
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
    ours: '按预注册风险预算报告覆盖率上界，结论为未通过验证，按阴性结果公开',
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
    { id: 'methodology', label: '方法论对照' },
  ];

  // 边注栏同时承担「<1536 时的页内目录」：卷脊目录只在 2xl 出现，
  // 1280–1535 这一档（评审最常用的笔记本尺寸）需要另一个入口，且两份目录互斥、不同屏重复。
  const aside = (
    <div className="flex flex-col gap-4">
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
      <SectionIndex items={toc} />
    </div>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
      <div className="pt-6">
        <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['research.title'] }]} />
        {/* 封面保留 h1：本卷第一节的标题是「规范 → 工具 → 应用」，与卷名「研究总览」不同字，
            所以不需要 titleTakenByFirstSection（它会省 35px，但会把全页唯一的 h1 挪进正文）。
            同屏只有封面一个 30px+ 标题，第一节的 40px 标题与它不构成重复。 */}
        {folio === undefined ? null : <DossierCover folio={folio} className="mt-4 gap-4 pb-5" />}
      </div>

      {/* 结论先行：封面之后第一屏就要让读者知道这一卷要证明什么 */}
      <ThesisBand className="mt-6">先声明前置条件，再做可证伪的检验，最后才谈结论。</ThesisBand>

      {/* 首章用 LeadChapter：比 Section 少 100 余 px 的空档，
          首屏就能露出三张链条卡片，而不是只露一个标题。 */}
      <LeadChapter
        id="chain"
        index="01"
        eyebrow={t['research.chain.title']}
        title="规范 → 工具 → 应用"
        className="mt-8"
      >
        <ol className="grid gap-6 lg:grid-cols-3">
          {CHAIN.map((stage, index) => {
            const Glyph = stage.glyph;
            return (
              <li key={stage.key} className="flex flex-col gap-2.5 border-t border-line pt-4">
                <div className="flex items-center gap-2">
                  <span className="label-num text-fg-subtle">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <Glyph className="size-4 text-brand" />
                </div>
                <h3 className="font-serif text-lg font-semibold text-fg">{stage.title}</h3>
                <p className="text-sm leading-relaxed text-fg-muted">{stage.body}</p>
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
        title="四项前置条件与「省略即反转」"
        description="省略哪一条，读者就会得出哪一条被反转的结论——它看起来合理，但那是测量系统制造出来的，不是模型的属性。"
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
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <ReversalGlyph className="size-4 text-fg-subtle" />
          <p className="text-sm leading-relaxed text-fg-muted">
            四条反转的并排对照、证据与验证范围在「四个反转」卷里。
          </p>
          <Link
            href="/reversals"
            className="tick-hover inline-flex items-center gap-2 text-sm font-medium text-brand"
          >
            打开四个反转
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </Section>

      <Section
        id="lines"
        index="03"
        tier="sm"
        eyebrow={t['home.lines.title']}
        title="两条研究线，一个方法"
        description="A 线检验评测数字是否可识别，B 线检验分割指标能否对齐临床决策；两条线都以阴性或受限的结论收尾。"
      >
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="flex flex-col gap-4 border-t border-line pt-5">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="brand">{t['research.lineA.title']}</Badge>
              <h3 className="font-serif text-xl font-bold text-fg">{t['home.lines.a.title']}</h3>
            </div>
            <p className="text-sm leading-relaxed text-fg-muted">{t['home.lines.a.desc']}</p>
            <dl className="flex flex-col gap-2">
              {LINE_A_ROWS.map((row) => (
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
              进入 A 线深潜
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex flex-col gap-4 border-t border-line pt-5">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="accent">{t['research.lineB.title']}</Badge>
              <Stamp label="阴性结果" tone="negative" />
              <h3 className="font-serif text-xl font-bold text-fg">{t['home.lines.b.title']}</h3>
            </div>
            <p className="text-sm leading-relaxed text-fg-muted">{t['home.lines.b.desc']}</p>
            <dl className="flex flex-col gap-2">
              {LINE_B_ROWS.map((row) => (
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
              进入 B 线深潜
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
        title="调用台账：逐级展开"
        description="交付单元数、调用次数与请求数是三件事。混用两级，就会把「做了多少」说错一个量级。"
      >
        <Waterfall steps={ledger} ariaLabel="调用台账：各级单位不同，不做加法" />
      </Section>

      <Section
        id="methodology"
        index="05"
        tier="sm"
        eyebrow="方法论对照"
        title="常见自报 vs 可证伪检验 vs 本项目做法"
        description="左列不是「错的写法」，而是「缺一步就不可检验的写法」；补上中列那一步，右列是本项目实际做了什么。"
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
