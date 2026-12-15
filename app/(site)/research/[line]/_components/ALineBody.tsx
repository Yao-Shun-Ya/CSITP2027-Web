import type { ReactNode } from 'react';
import { SilentFailureGlyph } from '@/components/art/glyphs';
import { Stamp } from '@/components/dossier/Stamp';
import { Section } from '@/components/layout/Section';
import { Reveal } from '@/components/motion/Reveal';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { FigureCard } from '@/components/sections/FigureCard';
import { ReversalCard, REVERSAL_CARD_LABELS_EN, REVERSAL_CARD_LABELS_ZH } from '@/components/sections/ReversalCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarCompare } from '@/components/viz/BarCompare';
import { DataTable } from '@/components/viz/DataTable';
import { ScatterPlot } from '@/components/viz/ScatterPlot';
import { Waterfall } from '@/components/viz/Waterfall';
import type { VizTone } from '@/components/viz/shared';
import { getFigures, getReversals, type Figure } from '@/lib/content';
import { formatClaim, getClaim, type ClaimId } from '@/lib/claims';
import type { Locale } from '@/lib/i18n/config';
import { pickLocalized } from '@/lib/shared/localized';
import { ClaimNumber, ClaimStat, StatCell } from '../../_components/ClaimStat';
import { LeadChapter } from '../../_components/LeadChapter';
import {
  fillCopyTemplate,
  splitCopyTemplate,
  type ALineCopy,
  type LinesCommonCopy,
} from './linesCopy';

const REVERSAL_TONES: readonly VizTone[] = ['brand', 'accent', 'warn', 'danger'];

/** 六个检查点与四家族：只放模型名与家族，AUROC 无对应 claim 故不放数值。 */
const CHECKPOINTS = [
  { model: 'MedGemma-4B', family: 'MedGemma' },
  { model: 'MedGemma-1.5', family: 'MedGemma' },
  { model: 'InternVL3.5-8B', family: 'InternVL' },
  { model: 'Qwen3-VL-8B', family: 'Qwen' },
  { model: 'Qwen2.5-VL-7B', family: 'Qwen' },
  { model: 'CheXagent-8B', family: 'CheXagent' },
] as const;

const LEDGER_STEPS: readonly { id: ClaimId; deltaFrom?: ClaimId }[] = [
  { id: 'calls.six_model_matrix', deltaFrom: 'calls.six_model_matrix' },
  { id: 'calls.six_plus_seventh', deltaFrom: 'calls.llava_med_seventh' },
  // 普查口径与矩阵口径不可相加（LLaVA-Med 两种计数差 400），所以这一级不给增量。
  { id: 'calls.stage41_census' },
  { id: 'calls.delivered_cells', deltaFrom: 'calls.delivered_cells' },
  { id: 'calls.known_requests_lower_bound', deltaFrom: 'calls.known_requests_lower_bound' },
] as const;

const GEOMETRY_ROWS = [
  { edge: 'geometry.edge_512', internvl: 'geometry.p1_512_internvl', qwen3: 'geometry.p1_512_qwen3' },
  { edge: 'geometry.edge_1024', internvl: 'geometry.p1_1024_internvl', qwen3: 'geometry.p1_1024_qwen3' },
  { edge: 'geometry.edge_2048', internvl: 'geometry.p1_2048_internvl', qwen3: 'geometry.p1_2048_qwen3' },
] as const;

const MAIN_FIGURE_IDS = [
  'main-fig01-four-reversals',
  'main-fig02-responsiveness',
  'main-fig03-silent-failure',
  'main-fig04-transfer',
  'main-fig05-blank-null',
  'main-fig06-selective',
  'main-fig07-risk-coverage',
] as const;

function numeric(id: Parameters<typeof getClaim>[0], locale: Locale): number {
  const value = getClaim(id, locale).value;

  return typeof value === 'number' ? value : 0;
}

interface ClaimTemplateProps {
  /** 来自 linesCopy 的句子模板，里面的 {key} 由 values 填充。 */
  template: string;
  values: Readonly<Record<string, string>>;
  /** 数字的排版类：默认与正文同字号，等宽 + tabular。 */
  valueClassName?: string;
}

/**
 * 句子模板 + claim 数字。
 *
 * 句子整句留在 linesCopy.ts（中英各自语序），数字在调用方经 `formatClaim` 取出、
 * 用 `label-num` 插回原位：这样既没有数字字面量，也没有把单位写死成中文。
 */
function ClaimTemplate({
  template,
  values,
  valueClassName = 'label-num text-sm text-fg',
}: ClaimTemplateProps): ReactNode {
  return splitCopyTemplate(template).map((segment, index) =>
    segment.key === null ? (
      <span key={index}>{segment.text}</span>
    ) : (
      <span key={index} className={valueClassName}>
        {values[segment.key] ?? ''}
      </span>
    ),
  );
}

export interface ALineBodyProps {
  locale: Locale;
  copy: ALineCopy;
  common: LinesCommonCopy;
}

export async function ALineBody({ locale, copy, common }: ALineBodyProps): Promise<ReactNode> {
  const [reversals, figures] = await Promise.all([getReversals(), getFigures('main')]);

  // 反转卡片的固定文案由这里按语言传下去：组件是 client 组件，拿不到服务端字典。
  const reversalCardLabels = locale === 'en' ? REVERSAL_CARD_LABELS_EN : REVERSAL_CARD_LABELS_ZH;

  const mainFigures: Figure[] = MAIN_FIGURE_IDS.map((id) => figures.find((item) => item.id === id)).filter(
    (item): item is Figure => item !== undefined,
  );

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
      // 台账各级单位并不相同（次 / 次 / 个唯一 cell / 次请求），单位随每一级自己的 claim 走。
      unit: claim.unitLabel[locale],
    };
  });

  const geometryRows = GEOMETRY_ROWS.map((row) => ({
    edge: formatClaim(row.edge, locale),
    internvl: formatClaim(row.internvl, locale),
    qwen3: formatClaim(row.qwen3, locale),
  }));

  const datasetUnit = getClaim('data.nih_chestxray14_studies', locale).unitLabel[locale];

  return (
    <>
      {/* 01 主矩阵：首章用 LeadChapter，标题下 40px 就是数字格，不再空一屏 */}
      <LeadChapter
        id="matrix"
        index="01"
        eyebrow={copy.matrix.eyebrow}
        title={copy.matrix.title}
        description={copy.matrix.description}
        className="mt-8"
      >
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <ClaimStat id="model.checkpoints" locale={locale} note={copy.matrix.notes.checkpoints} />
          <ClaimStat id="model.families" locale={locale} note={copy.matrix.notes.families} />
          <ClaimStat
            id="model.crossmodal_checkpoints"
            locale={locale}
            tone="accent"
            note={copy.matrix.notes.crossmodal}
          />
          <StatCell label={copy.matrix.statLabel} note={copy.matrix.statNote}>
            {/*
              区间不能折行：在 lg:grid-cols-4 的四列格里，28px 等宽数字 + 破折号会差 4px
              放不下，破折号会被甩到行尾，读起来像减法。这里降一档字号并禁止换行，
              数字仍然用 label-num（tabular），视觉上仍与其它三格的数字同族。
            */}
            <p className="flex items-baseline gap-x-1 whitespace-nowrap">
              <span className="label-num text-xl font-semibold text-warn">
                {formatClaim('model.clean_macro_auroc_min', locale)}
              </span>
              <span aria-hidden="true" className="text-fg-subtle">
                –
              </span>
              <span className="label-num text-xl font-semibold text-warn">
                {formatClaim('model.clean_macro_auroc_max', locale)}
              </span>
            </p>
          </StatCell>
        </div>

        <Reveal className="mt-6">
          <DataTable
            caption={copy.checkpoints.caption}
            columns={[
              { key: 'model', label: copy.checkpoints.columns[0] },
              { key: 'family', label: copy.checkpoints.columns[1] },
              { key: 'role', label: copy.checkpoints.columns[2] },
            ]}
            rows={CHECKPOINTS.map((row) => ({ ...row, role: copy.checkpoints.role }))}
          />
        </Reveal>
        <p className="mt-4 text-sm leading-relaxed text-fg-muted">
          <ClaimTemplate
            template={copy.matrix.crossmodalBody}
            values={{
              crossmodal: formatClaim('model.crossmodal_checkpoints', locale),
              local: formatClaim('model.crossmodal_local_checkpoints', locale),
            }}
          />
        </p>
      </LeadChapter>

      {/* 02 三层数据 */}
      <Section
        id="datasets"
        index="02"
        tier="sm"
        eyebrow={copy.datasets.eyebrow}
        title={copy.datasets.title}
        description={copy.datasets.description}
      >
        <Reveal>
          <BarCompare
            ariaLabel={copy.datasets.chartAria}
            unit={datasetUnit}
            data={[
              { label: copy.datasets.bars.nih, value: numeric('data.nih_chestxray14_studies', locale), tone: 'brand' },
              { label: copy.datasets.bars.padchest, value: numeric('data.padchest_studies', locale), tone: 'accent' },
              { label: copy.datasets.bars.openi, value: numeric('data.openi_studies', locale), tone: 'data-3' },
            ]}
          />
        </Reveal>
      </Section>

      {/* 03 调用台账 */}
      <Section
        id="ledger"
        index="03"
        tier="sm"
        eyebrow={copy.ledger.eyebrow}
        title={copy.ledger.title}
        description={copy.ledger.description}
      >
        <Reveal>
          <Waterfall
            steps={ledger}
            ariaLabel={copy.ledger.ariaLabel}
            descriptionTemplate={copy.ledger.descriptionTemplate}
          />
        </Reveal>
      </Section>

      {/* 04 四个反转 */}
      <Section
        id="reversals"
        index="04"
        tier="sm"
        eyebrow={copy.reversals.eyebrow}
        title={copy.reversals.title}
        description={copy.reversals.description}
      >
        <Stagger className="grid gap-4 lg:grid-cols-2" step={0.06}>
          {reversals.map((reversal, index) => (
            <StaggerItem key={reversal.id}>
              <ReversalCard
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
                tone={REVERSAL_TONES[index % REVERSAL_TONES.length] ?? 'brand'}
                index={index}
                labels={reversalCardLabels}
              />
            </StaggerItem>
          ))}
        </Stagger>
        <p className="mt-6 font-mono text-xs leading-relaxed text-fg-subtle">
          {common.sourcePrefix}
          {pickLocalized(reversals[0]?.source, locale) ?? ''}
        </p>
      </Section>

      {/* 05 静默失败象限 */}
      <Section
        id="silent-failure"
        index="05"
        tier="sm"
        eyebrow={copy.silent.eyebrow}
        title={copy.silent.title}
        description={copy.silent.description}
      >
        <Reveal>
          {/*
            V-8：显式域，与 /figures 的 main-fig03-silent-failure 同口径——
            x 对数 10⁻¹–10²（marker 触发率 %）、y 0…−20（损伤 pp）、左下阴影 x<1 且 y<−10。
            数据事实：噪声 (0.46, −17.22) 在阴影内，分辨率 (71.98, −18.77) 在右下；
            「损伤相当、触发率差两个数量级」与「左下角就是静默失败」两句文案因此成立。
            不再自动缩放 y：此前 −18.77…−17.22 被拉满整图，看起来像损伤天差地别。
          */}
          <ScatterPlot
            ariaLabel={copy.silent.chart.ariaLabel}
            xLabel={copy.silent.chart.xLabel}
            yLabel={copy.silent.chart.yLabel}
            locale={locale}
            xScale="log"
            xDomain={[0.1, 100]}
            yDomain={[-20, 0]}
            xNote={locale === 'zh' ? '对数刻度' : 'log scale'}
            quadrant={{
              xMax: 1,
              yMax: -10,
              label: locale === 'zh' ? '静默失败象限' : 'Silent-failure quadrant',
            }}
            showPointLabels
            series={[
              {
                label: copy.silent.chart.series,
                tone: 'brand',
                points: [
                  {
                    x: numeric('silent.noise_marker_rate_pct', locale),
                    y: numeric('silent.noise_damage_pp', locale),
                    label: copy.silent.chart.noise,
                    valueLabel: formatClaim('silent.noise_marker_rate_pct', locale),
                  },
                  {
                    x: numeric('silent.resolution_marker_rate_pct', locale),
                    y: numeric('silent.resolution_damage_pp', locale),
                    label: copy.silent.chart.resolution,
                    valueLabel: formatClaim('silent.resolution_marker_rate_pct', locale),
                  },
                ],
              },
            ]}
            referenceLines={[
              {
                axis: 'x',
                value: numeric('silent.noise_marker_rate_pct', locale),
                label: copy.silent.chart.reference,
              },
            ]}
          />
        </Reveal>
        <Reveal className="mt-8">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <SilentFailureGlyph className="size-4 text-danger" />
                  <CardTitle>{copy.silent.cards.noiseTitle}</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-1">
                <ClaimNumber id="silent.noise_damage_pp" locale={locale} size="lg" />
                <p className="text-xs leading-relaxed text-fg-muted">
                  {copy.silent.cards.noiseNote}{' '}
                  <ClaimNumber id="silent.noise_marker_rate_pct" locale={locale} size="sm" />
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{copy.silent.cards.resolutionTitle}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-1">
                <ClaimNumber id="silent.resolution_damage_pp" locale={locale} size="lg" />
                <p className="text-xs leading-relaxed text-fg-muted">
                  {copy.silent.cards.resolutionNote}{' '}
                  <ClaimNumber id="silent.resolution_marker_rate_pct" locale={locale} size="sm" />
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>{copy.silent.cards.ratioTitle}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-1">
                <ClaimNumber id="silent.marker_rate_ratio" locale={locale} size="lg" tone="warn" />
                <p className="text-xs leading-relaxed text-fg-muted">{copy.silent.cards.ratioNote}</p>
              </CardContent>
            </Card>
          </div>
        </Reveal>
      </Section>

      {/* 06 读出探针 vs 零样本 */}
      <Section
        id="probe"
        index="06"
        tier="sm"
        eyebrow={copy.probe.eyebrow}
        title={copy.probe.title}
        description={copy.probe.description}
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <Reveal>
            <Card>
              <CardHeader>
                <CardTitle>{copy.probe.probeTitle}</CardTitle>
                <p className="text-sm leading-relaxed text-fg-muted">{copy.probe.probeSubtitle}</p>
              </CardHeader>
              <CardContent>
                <BarCompare
                  ariaLabel={copy.probe.probeAria}
                  decimals={3}
                  data={[
                    { label: 'MedGemma-1.5', value: numeric('probe.medgemma15_auroc', locale), tone: 'brand' },
                    { label: 'InternVL3.5', value: numeric('probe.internvl35_auroc', locale), tone: 'accent' },
                    { label: 'Qwen3-VL', value: numeric('probe.qwen3vl_auroc', locale), tone: 'data-3' },
                  ]}
                />
              </CardContent>
            </Card>
          </Reveal>

          <Reveal delay={0.08}>
            <Card>
              <CardHeader>
                <CardTitle>{copy.probe.promptedTitle}</CardTitle>
                <p className="text-sm leading-relaxed text-fg-muted">{copy.probe.promptedSubtitle}</p>
              </CardHeader>
              <CardContent>
                <BarCompare
                  ariaLabel={copy.probe.promptedAria}
                  decimals={3}
                  data={[
                    { label: 'MedGemma-1.5', value: numeric('probe.medgemma15_prompted', locale), tone: 'brand' },
                    { label: 'InternVL3.5', value: numeric('probe.internvl35_prompted', locale), tone: 'accent' },
                    { label: 'Qwen3-VL', value: numeric('probe.qwen3vl_prompted', locale), tone: 'data-3' },
                  ]}
                />
              </CardContent>
            </Card>
          </Reveal>
        </div>
        <p className="mt-6 text-sm leading-relaxed text-fg-muted">
          <ClaimTemplate
            template={copy.probe.baselineBody}
            values={{
              dense: formatClaim('probe.densenet121_macro_auroc', locale),
              lo: formatClaim('probe.vlm_macro_auroc_lo', locale),
              hi: formatClaim('probe.vlm_macro_auroc_hi', locale),
            }}
          />
        </p>
      </Section>

      {/* 07 几何 sweep */}
      <Section
        id="geometry"
        index="07"
        tier="sm"
        eyebrow={copy.geometry.eyebrow}
        title={copy.geometry.title}
        description={copy.geometry.description}
      >
        <Reveal>
          <DataTable
            caption={fillCopyTemplate(copy.geometry.caption, {
              images: formatClaim('data.geometry_images', locale),
            })}
            columns={[
              { key: 'edge', label: copy.geometry.columns[0], align: 'right' },
              { key: 'internvl', label: copy.geometry.columns[1], align: 'right' },
              { key: 'qwen3', label: copy.geometry.columns[2], align: 'right' },
            ]}
            rows={geometryRows}
            highlightRow={2}
          />
        </Reveal>
        <p className="mt-6 text-sm leading-relaxed text-fg-muted">
          <ClaimTemplate
            template={copy.geometry.body}
            values={{
              sweep: formatClaim('calls.geometry_sweep', locale),
              images: formatClaim('data.geometry_images', locale),
              iLo: formatClaim('geometry.internvl_clean_auroc_lo', locale),
              iHi: formatClaim('geometry.internvl_clean_auroc_hi', locale),
              qLo: formatClaim('geometry.qwen3_clean_auroc_lo', locale),
              qHi: formatClaim('geometry.qwen3_clean_auroc_hi', locale),
            }}
          />
        </p>
      </Section>

      {/* 08 阴性结果：裁决章只用 Stamp，不再和 Badge 混用 */}
      <Section
        id="negative"
        index="08"
        tier="sm"
        eyebrow={copy.negative.eyebrow}
        title={copy.negative.title}
        description={copy.negative.description}
      >
        <Reveal>
          <Card className="border-danger">
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Stamp label={copy.negative.stamp} tone="negative" />
                <span className="text-xs text-fg-subtle">{copy.negative.stampNote}</span>
              </div>
              <CardTitle>{copy.negative.cardTitle}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
                <ClaimStat id="selective.risk_budget_pct" locale={locale} />
                <ClaimStat
                  id="selective.coverage_at_5pct_risk_max_pct"
                  locale={locale}
                  tone="danger"
                  note={copy.negative.coverageNote}
                />
                <ClaimStat
                  id="selective.composite_auroc_gain_max"
                  locale={locale}
                  note={copy.negative.gainNote}
                />
              </div>
              <p className="text-sm leading-relaxed text-fg">{copy.negative.body}</p>
              <p className="font-mono text-xs leading-relaxed text-fg-subtle">
                {common.sourcePrefix}
                {getClaim('selective.coverage_at_5pct_risk_max_pct', locale).source}
              </p>
            </CardContent>
          </Card>
        </Reveal>
      </Section>

      {/* 09 相关图表 */}
      <Section
        id="figures"
        index="09"
        tier="sm"
        eyebrow={copy.figures.eyebrow}
        title={copy.figures.title}
        description={copy.figures.description}
      >
        <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" step={0.06}>
          {mainFigures.map((figure) => (
            <StaggerItem key={figure.id}>
              <FigureCard
                src={figure.src}
                alt={figure.alt[locale]}
                title={figure.title[locale]}
                caption={figure.caption[locale]}
                source={pickLocalized(figure.source, locale)}
                pdfHref={figure.pdf}
              />
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
    </>
  );
}
