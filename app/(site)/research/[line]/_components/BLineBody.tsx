import type { ReactNode } from 'react';
import { QwkGlyph } from '@/components/art/glyphs';
import { Stamp } from '@/components/dossier/Stamp';
import { Section } from '@/components/layout/Section';
import { Reveal } from '@/components/motion/Reveal';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { FigureCard } from '@/components/sections/FigureCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarCompare } from '@/components/viz/BarCompare';
import { DataTable } from '@/components/viz/DataTable';
import { QwkCeiling } from '@/components/viz/QwkCeiling';
import { getFigures, type Figure } from '@/lib/content';
import { formatClaim, getClaim, type ClaimId } from '@/lib/claims';
import type { Locale } from '@/lib/i18n/config';
import { ClaimStat } from '../../_components/ClaimStat';
import { LeadChapter } from '../../_components/LeadChapter';
import { LayerComparator, type LayerStem } from './LayerComparator';
import {
  fillCopyTemplate,
  splitCopyTemplate,
  type BLineCopy,
  type LinesCommonCopy,
} from './linesCopy';
import layerManifest from '@/public/data/manifest.json';
import { pickLocalized } from '@/lib/shared/localized';

const ARCHITECTURES = [
  { key: 'mgdformer', label: 'MGD-Former', dice: 'mgd.dice_mgdformer', hd95: 'mgd.hd95_mgdformer_px' },
  { key: 'segresnet', label: 'SegResNet', dice: 'mgd.dice_segresnet', hd95: 'mgd.hd95_segresnet_px' },
  { key: 'attentionunet', label: 'AttentionUNet', dice: 'mgd.dice_attentionunet', hd95: 'mgd.hd95_attentionunet_px' },
  { key: 'unet', label: 'UNet', dice: 'mgd.dice_unet', hd95: 'mgd.hd95_unet_px' },
] as const;

interface PreregCriterion {
  code: 'C1' | 'C2' | 'C3';
  threshold: ClaimId;
  observed: ClaimId;
  verdict: 'pass' | 'fail';
  /** C1 的配对 bootstrap 置信区间：含 0 是 FAIL 的直接证据。 */
  interval?: { lo: ClaimId; hi: ClaimId };
}

/**
 * 预注册判据：阈值、实测与裁决三者必须同屏，缺一个就可能被读成「基本通过」。
 * 判据名与判据内容在 linesCopy.ts（按语言取），这里只留结构与 claim id。
 */
const PREREG_CRITERIA: readonly PreregCriterion[] = [
  {
    code: 'C1',
    threshold: 'prereg.c1_min_delta_qwk',
    observed: 'prereg.c1_observed_delta_qwk',
    verdict: 'fail',
    interval: { lo: 'prereg.c1_ci_lo', hi: 'prereg.c1_ci_hi' },
  },
  {
    code: 'C2',
    threshold: 'prereg.c2_max_dice_drop',
    observed: 'prereg.c2_observed_dice_delta',
    verdict: 'pass',
  },
  {
    code: 'C3',
    threshold: 'prereg.c3_min_flip_drop_pp',
    observed: 'prereg.c3_observed_flip_pp',
    verdict: 'fail',
  },
];

const SPEARMAN = [
  { id: 'mgd.spearman_dice', label: 'Dice', tone: 'warn' },
  { id: 'mgd.spearman_dropout_error', label: 'dropout-ratio error', tone: 'ok' },
  { id: 'mgd.spearman_assd', label: 'ASSD', tone: 'accent' },
  { id: 'mgd.spearman_cldice', label: 'clDice', tone: 'brand' },
] as const;

const MGD_FIGURE_IDS = ['mgd-qualitative', 'mgd-flip-curve'] as const;
const STAGE2_FIGURE_IDS = ['stage2-fig10-clinical-workflow'] as const;

function numeric(id: ClaimId, locale: Locale): number {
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
 * 句子模板 + claim 数字：句子整句留在 linesCopy.ts，数字经 `formatClaim` 取出后
 * 用 `label-num` 插回原位，组件里既没有数字字面量也没有写死的中文单位。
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

export interface BLineBodyProps {
  locale: Locale;
  copy: BLineCopy;
  common: LinesCommonCopy;
}

export async function BLineBody({ locale, copy, common }: BLineBodyProps): Promise<ReactNode> {
  const [mgdFigures, stage2Figures] = await Promise.all([getFigures('mgd'), getFigures('stage2')]);

  const related: Figure[] = [...MGD_FIGURE_IDS, ...STAGE2_FIGURE_IDS]
    .map((id) => [...mgdFigures, ...stage2Figures].find((item) => item.id === id))
    .filter((item): item is Figure => item !== undefined);

  const stems: LayerStem[] = layerManifest.images.map((item) => ({
    stem: item.stem,
    layers: item.layers,
  }));

  const diceData = ARCHITECTURES.map((item) => ({
    label: item.label,
    value: numeric(item.dice, locale),
    tone: item.key === 'mgdformer' ? ('brand' as const) : ('data-1' as const),
  }));

  const diceRows = ARCHITECTURES.map((item) => ({
    architecture: item.label,
    dice: formatClaim(item.dice, locale),
    hd95: formatClaim(item.hd95, locale),
  }));

  // 患者编号的标称值与去重值都来自 claims，差值在这里算，页面里不写「相差 18」这类字面量。
  const docSubjects = getClaim('data.mgd1k_doc_subjects', locale).value;
  const dedupPatients = getClaim('data.mgd1k_patients', locale).value;
  const subjectGap =
    typeof docSubjects === 'number' && typeof dedupPatients === 'number'
      ? Math.abs(dedupPatients - docSubjects)
      : undefined;
  const subjectGapText =
    subjectGap === undefined ? undefined : new Intl.NumberFormat('en-US').format(subjectGap);

  const docSubjectsText = formatClaim('data.mgd1k_doc_subjects', locale);
  const dedupPatientsText = formatClaim('data.mgd1k_patients', locale);

  return (
    <>
      {/* 01 数据集：首章用 LeadChapter，标题下直接就是四个数字 */}
      <LeadChapter
        id="dataset"
        index="01"
        eyebrow={copy.dataset.eyebrow}
        title={copy.dataset.title}
        description={copy.dataset.description}
        className="mt-8"
      >
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <ClaimStat id="data.mgd1k_public_images" locale={locale} note={copy.dataset.notes.publicImages} />
          <ClaimStat
            id="data.mgd1k_dedup_cases"
            locale={locale}
            tone="accent"
            note={copy.dataset.notes.dedup}
          />
          <ClaimStat
            id="data.mgd1k_patients"
            locale={locale}
            tone="warn"
            note={copy.dataset.notes.patients}
          />
          <ClaimStat
            id="mgd.reader_rounds"
            locale={locale}
            note={fillCopyTemplate(copy.dataset.notes.readers, {
              readers: formatClaim('mgd.readers', locale),
            })}
          />
        </div>
        <p className="mt-5 text-sm leading-relaxed text-fg-muted">
          {subjectGapText === undefined ? (
            <ClaimTemplate
              template={copy.dataset.bodyNoGap}
              values={{ doc: docSubjectsText, dedup: dedupPatientsText }}
            />
          ) : (
            <ClaimTemplate
              template={copy.dataset.bodyGap}
              values={{ doc: docSubjectsText, dedup: dedupPatientsText, gap: subjectGapText }}
            />
          )}
        </p>
      </LeadChapter>

      {/* 02 实验设计 */}
      <Section
        id="design"
        index="02"
        tier="sm"
        eyebrow={copy.design.eyebrow}
        title={copy.design.title}
        description={copy.design.description}
      >
        <Reveal>
          <DataTable
            caption={copy.design.caption}
            columns={[
              { key: 'item', label: copy.design.columns[0] },
              { key: 'value', label: copy.design.columns[1], align: 'right' },
            ]}
            rows={[
              {
                item: copy.design.rows.foldsSeedsArch,
                value: `${formatClaim('mgd.folds', locale)} × ${formatClaim('mgd.seeds', locale)} × ${formatClaim('mgd.architectures', locale)}`,
              },
              { item: copy.design.rows.independentRuns, value: formatClaim('mgd.independent_runs', locale) },
              { item: copy.design.rows.epochs, value: formatClaim('mgd.epochs', locale) },
              { item: copy.design.rows.learningRate, value: formatClaim('mgd.learning_rate', locale) },
              { item: copy.design.rows.batchSize, value: formatClaim('mgd.batch_size', locale) },
              { item: copy.design.rows.emaDecay, value: formatClaim('mgd.ema_decay', locale) },
              { item: copy.design.rows.patchSize, value: formatClaim('mgd.patch_size', locale) },
              { item: copy.design.rows.tta, value: formatClaim('mgd.tta_views', locale) },
              { item: copy.design.rows.totalHours, value: formatClaim('mgd.total_train_hours', locale) },
              {
                item: copy.design.rows.gpu,
                value: `${formatClaim('hardware.gpu_model', locale)} ${formatClaim('hardware.gpu_vram_gb', locale)}`,
              },
              { item: copy.design.rows.cpu, value: formatClaim('hardware.cpu_model', locale) },
              {
                item: copy.design.rows.ram,
                value: `${formatClaim('hardware.ram_gb', locale)} ${formatClaim('hardware.ram_spec', locale)}`,
              },
            ]}
          />
        </Reveal>
        <p className="mt-4 text-sm leading-relaxed text-fg-muted">
          <ClaimTemplate
            template={copy.design.body}
            values={{
              images: formatClaim('mgd.split_images', locale),
              patients: formatClaim('mgd.split_patients', locale),
            }}
          />
        </p>
      </Section>

      {/* 03 四架构主结果 */}
      <Section
        id="results"
        index="03"
        tier="sm"
        eyebrow={copy.results.eyebrow}
        title={copy.results.title}
        description={copy.results.description}
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <Reveal>
            <Card>
              <CardHeader>
                <CardTitle>{copy.results.diceTitle}</CardTitle>
                <p className="text-sm leading-relaxed text-fg-muted">{copy.results.diceSubtitle}</p>
              </CardHeader>
              <CardContent>
                <BarCompare ariaLabel={copy.results.diceAria} decimals={4} data={diceData} />
              </CardContent>
            </Card>
          </Reveal>

          <Reveal delay={0.08}>
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <QwkGlyph className="size-4 text-accent" />
                  <CardTitle>{copy.results.ceilingTitle}</CardTitle>
                </div>
                <p className="text-sm leading-relaxed text-fg-muted">{copy.results.ceilingSubtitle}</p>
              </CardHeader>
              <CardContent>
                <QwkCeiling
                  ariaLabel={copy.results.ceilingAria}
                  ceilings={[
                    {
                      label: copy.results.labels.image,
                      value: numeric('mgd.qwk_ceiling_image', locale),
                      tone: 'warn',
                    },
                    {
                      label: copy.results.labels.patient,
                      value: numeric('mgd.qwk_ceiling_patient', locale),
                      tone: 'warn',
                    },
                    {
                      label: copy.results.labels.human,
                      value: numeric('mgd.human_ceiling', locale),
                      tone: 'accent',
                    },
                  ]}
                  reference={{
                    value: numeric('mgd.human_ceiling', locale),
                    label: copy.results.labels.human,
                  }}
                />
              </CardContent>
            </Card>
          </Reveal>
        </div>

        <Reveal className="mt-8">
          <DataTable
            caption={copy.results.caption}
            columns={[
              { key: 'architecture', label: copy.results.columns[0] },
              { key: 'dice', label: copy.results.columns[1], align: 'right' },
              { key: 'hd95', label: copy.results.columns[2], align: 'right' },
            ]}
            rows={diceRows}
            highlightRow={0}
          />
        </Reveal>
      </Section>

      {/* 04 预注册判据裁决：PASS / FAIL 一律用同一枚裁决章，不混用三种样式 */}
      <Section
        id="verdict"
        index="04"
        tier="sm"
        eyebrow={formatClaim('prereg.bootstrap_resamples', locale)}
        title={copy.verdict.title}
        description={copy.verdict.description}
      >
        <Stagger className="grid gap-4 lg:grid-cols-3" step={0.08}>
          {PREREG_CRITERIA.map((item) => {
            const passed = item.verdict === 'pass';
            const criterion = copy.verdict.criteria[item.code];

            return (
              <StaggerItem key={item.code}>
                <Card className="flex h-full flex-col">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle>{criterion.name}</CardTitle>
                      <Stamp
                        code={item.code}
                        label={passed ? 'PASS' : 'FAIL'}
                        tone={passed ? 'pass' : 'fail'}
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <p className="text-sm leading-relaxed text-fg-muted">{criterion.criterion}</p>
                    <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
                      <span className="text-xs text-fg-subtle">{copy.verdict.thresholdLabel}</span>
                      <span className="label-num text-sm text-fg tabular">
                        {formatClaim(item.threshold, locale)}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
                      <span className="text-xs text-fg-subtle">{copy.verdict.observedLabel}</span>
                      <span className="label-num text-sm text-fg tabular">
                        {formatClaim(item.observed, locale)}
                      </span>
                    </div>
                    {item.interval === undefined ? null : (
                      <p className="text-xs leading-relaxed text-fg-muted">
                        <ClaimTemplate
                          template={copy.verdict.intervalBody}
                          valueClassName="label-num text-xs"
                          values={{
                            lo: formatClaim(item.interval.lo, locale),
                            hi: formatClaim(item.interval.hi, locale),
                          }}
                        />
                      </p>
                    )}
                    <p className="font-mono text-xs leading-relaxed text-fg-subtle">
                      {common.sourcePrefix}
                      {getClaim(item.observed, locale).source}
                    </p>
                  </CardContent>
                </Card>
              </StaggerItem>
            );
          })}
        </Stagger>

        <Reveal className="mt-8">
          <Card className="border-danger">
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Stamp label={copy.verdict.negativeStamp} tone="negative" />
                <span className="text-xs text-fg-subtle">{copy.verdict.negativeNote}</span>
              </div>
              <CardTitle>{copy.verdict.cardTitle}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
                <ClaimStat id="prereg.c1_observed_delta_qwk" locale={locale} tone="danger" size="lg" />
                <ClaimStat id="prereg.c3_observed_flip_pp" locale={locale} tone="danger" size="lg" />
                <ClaimStat id="prereg.c3_observed_flip_rate_pct" locale={locale} size="lg" />
              </div>
              <p className="text-sm leading-relaxed text-fg">
                <ClaimTemplate
                  template={copy.verdict.body}
                  values={{
                    gain: formatClaim('prereg.unet_qwk_gain', locale),
                    lo: formatClaim('prereg.unet_qwk_ci_lo', locale),
                    hi: formatClaim('prereg.unet_qwk_ci_hi', locale),
                    p: formatClaim('prereg.unet_qwk_p', locale),
                  }}
                />
              </p>
              <p className="text-sm leading-relaxed text-fg-muted">{copy.verdict.note}</p>
            </CardContent>
          </Card>
        </Reveal>
      </Section>

      {/* 05 跨 run 相关性 */}
      <Section
        id="spearman"
        index="05"
        tier="sm"
        eyebrow={copy.spearman.eyebrow}
        title={copy.spearman.title}
        description={copy.spearman.description}
      >
        <Reveal>
          <BarCompare
            ariaLabel={copy.spearman.ariaLabel}
            decimals={2}
            data={SPEARMAN.map((item) => ({
              label: item.label,
              value: Math.abs(numeric(item.id, locale)),
              tone: item.tone,
            }))}
          />
        </Reveal>
        <Reveal className="mt-6">
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            {SPEARMAN.map((item) => (
              <ClaimStat
                key={item.id}
                id={item.id}
                locale={locale}
                note={
                  numeric(item.id, locale) < 0
                    ? copy.spearman.negativeDirection
                    : copy.spearman.positiveDirection
                }
                tone={numeric(item.id, locale) < 0 ? 'danger' : 'fg'}
              />
            ))}
          </div>
        </Reveal>
      </Section>

      {/* 06 人类天花板 */}
      <Section
        id="ceiling"
        index="06"
        tier="sm"
        eyebrow={copy.ceiling.eyebrow}
        title={copy.ceiling.title}
        description={copy.ceiling.description}
      >
        <Reveal>
          <QwkCeiling
            ariaLabel={copy.ceiling.ariaLabel}
            ceilings={[
              {
                label: copy.ceiling.labels.pairwise,
                value: numeric('mgd.qwk_pairwise', locale),
                tone: 'accent',
              },
              {
                label: copy.ceiling.labels.crossRater,
                value: numeric('mgd.qwk_cross_rater', locale),
                tone: 'accent',
              },
              { label: copy.ceiling.labels.icc, value: numeric('mgd.icc', locale), tone: 'accent' },
              {
                label: copy.ceiling.labels.sixReading,
                value: numeric('mgd.qwk_six_reading_mean', locale),
                tone: 'warn',
              },
              {
                label: copy.ceiling.labels.human,
                value: numeric('mgd.human_ceiling', locale),
                tone: 'brand',
              },
              {
                label: copy.ceiling.labels.imageCeiling,
                value: numeric('mgd.qwk_ceiling_image', locale),
                tone: 'danger',
              },
            ]}
            reference={{ value: numeric('mgd.human_ceiling', locale), label: copy.ceiling.referenceLabel }}
          />
        </Reveal>
        <p className="mt-6 text-sm leading-relaxed text-fg-muted">
          <ClaimTemplate
            template={copy.ceiling.body}
            values={{
              image: formatClaim('mgd.qwk_ceiling_image', locale),
              patient: formatClaim('mgd.qwk_ceiling_patient', locale),
              human: formatClaim('mgd.human_ceiling', locale),
            }}
          />
        </p>
      </Section>

      {/* 07 外部零样本 */}
      <Section
        id="external"
        index="07"
        tier="sm"
        eyebrow={copy.external.eyebrow}
        title={copy.external.title}
        description={copy.external.description}
      >
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <ClaimStat id="data.camg_external_cases" locale={locale} note={copy.external.notes.cases} />
          <ClaimStat
            id="mgd.external_camg_dice"
            locale={locale}
            tone="warn"
            note={fillCopyTemplate(copy.external.notes.dice, {
              sd: formatClaim('mgd.external_camg_dice_sd', locale),
            })}
          />
          <ClaimStat
            id="mgd.external_camg_hd95_px"
            locale={locale}
            tone="warn"
            note={copy.external.notes.hd95}
          />
          <ClaimStat
            id="mgd.external_camg_instance_f1"
            locale={locale}
            tone="danger"
            note={copy.external.notes.instanceF1}
          />
        </div>
      </Section>

      {/* 08 影像三层叠加对比器 */}
      <Section
        id="layers"
        index="08"
        tier="sm"
        eyebrow={copy.layers.eyebrow}
        title={copy.layers.title}
        description={copy.layers.description}
      >
        <Reveal>
          <LayerComparator stems={stems} copy={copy.layers} />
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
          {related.map((figure) => (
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
