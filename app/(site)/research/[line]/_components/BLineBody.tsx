import type { ReactNode } from 'react';
import { QwkGlyph } from '@/components/art/glyphs';
import { Stamp } from '@/components/dossier';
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
import layerManifest from '@/public/data/manifest.json';

const ARCHITECTURES = [
  { key: 'mgdformer', label: 'MGD-Former', dice: 'mgd.dice_mgdformer', hd95: 'mgd.hd95_mgdformer_px' },
  { key: 'segresnet', label: 'SegResNet', dice: 'mgd.dice_segresnet', hd95: 'mgd.hd95_segresnet_px' },
  { key: 'attentionunet', label: 'AttentionUNet', dice: 'mgd.dice_attentionunet', hd95: 'mgd.hd95_attentionunet_px' },
  { key: 'unet', label: 'UNet', dice: 'mgd.dice_unet', hd95: 'mgd.hd95_unet_px' },
] as const;

interface PreregCriterion {
  code: string;
  /** 判据名：卡片标题用它，避免三张卡都叫「判据」。 */
  name: string;
  criterion: string;
  threshold: ClaimId;
  observed: ClaimId;
  verdict: 'pass' | 'fail';
  /** C1 的配对 bootstrap 95% 置信区间：含 0 是 FAIL 的直接证据。 */
  interval?: { lo: ClaimId; hi: ClaimId };
}

/** 预注册判据：阈值、实测与裁决三者必须同屏，缺一个就可能被读成「基本通过」。 */
const PREREG_CRITERIA: readonly PreregCriterion[] = [
  {
    code: 'C1',
    name: '决策 QWK 提升',
    criterion: '决策 QWK 提升达到预注册阈值，且患者级配对 bootstrap 区间跨过零点',
    threshold: 'prereg.c1_min_delta_qwk',
    observed: 'prereg.c1_observed_delta_qwk',
    verdict: 'fail',
    interval: { lo: 'prereg.c1_ci_lo', hi: 'prereg.c1_ci_hi' },
  },
  {
    code: 'C2',
    name: 'Dice 不下降',
    criterion: 'Dice 下降不超过预注册上限',
    threshold: 'prereg.c2_max_dice_drop',
    observed: 'prereg.c2_observed_dice_delta',
    verdict: 'pass',
  },
  {
    code: 'C3',
    name: 'flip 率下降',
    criterion: 'flip 率下降达到预注册下限',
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

export interface BLineBodyProps {
  locale: Locale;
}

export async function BLineBody({ locale }: BLineBodyProps): Promise<ReactNode> {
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

  return (
    <>
      {/* 01 数据集：首章用 LeadChapter，标题下直接就是四个数字 */}
      <LeadChapter
        id="dataset"
        index="01"
        eyebrow="MGD-1K 数据集"
        title="公开标称规模与去重后规模不同"
        description="公开标称规模、去重后病例与患者编号是三套口径，不能互相替代；患者编号是全篇最未核实的假设。"
        className="mt-8"
      >
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <ClaimStat id="data.mgd1k_public_images" locale={locale} note="数据集标称规模" />
          <ClaimStat
            id="data.mgd1k_dedup_cases"
            locale={locale}
            tone="accent"
            note="按数值研究编号去重"
          />
          <ClaimStat
            id="data.mgd1k_patients"
            locale={locale}
            tone="warn"
            note="文档标称值另计，两者差异无法核实"
          />
          <ClaimStat
            id="mgd.reader_rounds"
            locale={locale}
            note={`${formatClaim('mgd.readers', locale)}；数据集自带参考标准，不是本项目实施的判读`}
          />
        </div>
        <p className="mt-5 text-sm leading-relaxed text-fg-muted">
          数据集文档标称{' '}
          <span className="label-num text-sm text-fg">{formatClaim('data.mgd1k_doc_subjects', locale)}</span>
          ，去重后得到{' '}
          <span className="label-num text-sm text-fg">{formatClaim('data.mgd1k_patients', locale)}</span>
          {subjectGap === undefined ? null : (
            <>
              ，两者相差{' '}
              <span className="label-num text-sm text-fg">
                {new Intl.NumberFormat('en-US').format(subjectGap)}
              </span>
            </>
          )}
          ；论文把这条差异明确标注为「无法核实」，不当作已经解决的清洗问题。
        </p>
      </LeadChapter>

      {/* 02 实验设计 */}
      <Section
        id="design"
        index="02"
        tier="sm"
        eyebrow="实验设计"
        title="独立训练的统一配方"
        description="四次架构、折与种子全部走同一套超参；患者级划分避免同患者跨折泄漏，预注册判据在代码里硬编码，结果出来之后不再修改。"
      >
        <Reveal>
          <DataTable
            caption="训练与评测配方（四次架构 × 折 × 种子共用同一套超参）"
            columns={[
              { key: 'item', label: '项目' },
              { key: 'value', label: '取值', align: 'right' },
            ]}
            rows={[
              {
                item: '折数 × 种子 × 架构',
                value: `${formatClaim('mgd.folds', locale)} × ${formatClaim('mgd.seeds', locale)} × ${formatClaim('mgd.architectures', locale)}`,
              },
              { item: '独立训练次数', value: formatClaim('mgd.independent_runs', locale) },
              { item: '训练轮数', value: formatClaim('mgd.epochs', locale) },
              { item: '学习率', value: formatClaim('mgd.learning_rate', locale) },
              { item: '批大小', value: formatClaim('mgd.batch_size', locale) },
              { item: 'EMA 衰减', value: formatClaim('mgd.ema_decay', locale) },
              { item: '训练分块', value: formatClaim('mgd.patch_size', locale) },
              { item: '测试时增强', value: formatClaim('mgd.tta_views', locale) },
              { item: '合计时长', value: formatClaim('mgd.total_train_hours', locale) },
              {
                item: 'GPU',
                value: `${formatClaim('hardware.gpu_model', locale)} ${formatClaim('hardware.gpu_vram_gb', locale)}`,
              },
              { item: 'CPU', value: formatClaim('hardware.cpu_model', locale) },
              {
                item: '内存',
                value: `${formatClaim('hardware.ram_gb', locale)} ${formatClaim('hardware.ram_spec', locale)}`,
              },
            ]}
          />
        </Reveal>
        <p className="mt-4 text-sm leading-relaxed text-fg-muted">
          患者级划分共{' '}
          <span className="label-num text-sm text-fg">{formatClaim('mgd.split_images', locale)}</span>
          ，涉及{' '}
          <span className="label-num text-sm text-fg">{formatClaim('mgd.split_patients', locale)}</span>
          。
        </p>
      </Section>

      {/* 03 四架构主结果 */}
      <Section
        id="results"
        index="03"
        tier="sm"
        eyebrow="四架构主结果"
        title="Dice 最高不等于决策最优"
        description="Dice 与 HD95 只是分割层面的指标；HD95 单位是像素、未做物理标定，不能读成毫米。"
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <Reveal>
            <Card>
              <CardHeader>
                <CardTitle>患者级 Dice</CardTitle>
                <p className="text-sm leading-relaxed text-fg-muted">四架构，同一套训练配方</p>
              </CardHeader>
              <CardContent>
                <BarCompare ariaLabel="四架构患者级 Dice" decimals={4} data={diceData} />
              </CardContent>
            </Card>
          </Reveal>

          <Reveal delay={0.08}>
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <QwkGlyph className="size-4 text-accent" />
                  <CardTitle>单标量通道 QWK 上限</CardTitle>
                </div>
                <p className="text-sm leading-relaxed text-fg-muted">
                  掩膜完美、切点在同一数据上拟合到最优时的信息上限
                </p>
              </CardHeader>
              <CardContent>
                <QwkCeiling
                  ariaLabel="单标量通道 QWK 上限"
                  ceilings={[
                    { label: '图像级', value: numeric('mgd.qwk_ceiling_image', locale), tone: 'warn' },
                    { label: '患者级', value: numeric('mgd.qwk_ceiling_patient', locale), tone: 'warn' },
                    {
                      label: '人-人天花板',
                      value: numeric('mgd.human_ceiling', locale),
                      tone: 'accent',
                    },
                  ]}
                  reference={{
                    value: numeric('mgd.human_ceiling', locale),
                    label: '人-人天花板',
                  }}
                />
              </CardContent>
            </Card>
          </Reveal>
        </div>

        <Reveal className="mt-8">
          <DataTable
            caption="四架构 Dice 与 HD95 双指标（HD95 单位 px，未做物理标定）"
            columns={[
              { key: 'architecture', label: '架构' },
              { key: 'dice', label: '患者级 Dice', align: 'right' },
              { key: 'hd95', label: '患者级 HD95（px）', align: 'right' },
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
        title="预注册判据裁决：C1 FAIL / C2 PASS / C3 FAIL"
        description="判据在训练前声明并在代码中硬编码，结果出来之后不再修改。三条判据的裁决必须一起读：只读 C2 会得出「干预有效」的相反结论。"
      >
        <Stagger className="grid gap-4 lg:grid-cols-3" step={0.08}>
          {PREREG_CRITERIA.map((item) => {
            const passed = item.verdict === 'pass';
            return (
              <StaggerItem key={item.code}>
                <Card className="flex h-full flex-col">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle>{item.name}</CardTitle>
                      <Stamp
                        code={item.code}
                        label={passed ? 'PASS' : 'FAIL'}
                        tone={passed ? 'pass' : 'fail'}
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-3">
                    <p className="text-sm leading-relaxed text-fg-muted">{item.criterion}</p>
                    <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
                      <span className="text-xs text-fg-subtle">阈值</span>
                      <span className="label-num text-sm text-fg tabular">
                        {formatClaim(item.threshold, locale)}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
                      <span className="text-xs text-fg-subtle">实测</span>
                      <span className="label-num text-sm text-fg tabular">
                        {formatClaim(item.observed, locale)}
                      </span>
                    </div>
                    {item.interval === undefined ? null : (
                      <p className="text-xs leading-relaxed text-fg-muted">
                        置信区间 [
                        <span className="label-num text-xs">
                          {formatClaim(item.interval.lo, locale)}
                        </span>
                        ,{' '}
                        <span className="label-num text-xs">
                          {formatClaim(item.interval.hi, locale)}
                        </span>
                        ]，跨过零点。
                      </p>
                    )}
                    <p className="font-mono text-xs leading-relaxed text-fg-subtle">
                      出处：{getClaim(item.observed, locale).source}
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
                <Stamp label="H0 不被拒绝" tone="negative" />
                <span className="text-xs text-fg-subtle">阴性结果 · 按原样公开</span>
              </div>
              <CardTitle>决策对齐训练干预未通过预注册判据</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
                <ClaimStat id="prereg.c1_observed_delta_qwk" locale={locale} tone="danger" size="lg" />
                <ClaimStat id="prereg.c3_observed_flip_pp" locale={locale} tone="danger" size="lg" />
                <ClaimStat id="prereg.c3_observed_flip_rate_pct" locale={locale} size="lg" />
              </div>
              <p className="text-sm leading-relaxed text-fg">
                C1 实测 ΔQWK 未达阈值且置信区间跨过零点；C3 实测 flip 率下降幅度未达阈值。QWK 增益只在 UNet 上显著（
                <span className="label-num text-sm text-fg">
                  {formatClaim('prereg.unet_qwk_gain', locale)}
                </span>
                ，置信区间 [
                <span className="label-num text-sm text-fg">
                  {formatClaim('prereg.unet_qwk_ci_lo', locale)}
                </span>
                ,{' '}
                <span className="label-num text-sm text-fg">
                  {formatClaim('prereg.unet_qwk_ci_hi', locale)}
                </span>
                ]，p ={' '}
                <span className="label-num text-sm text-fg">{formatClaim('prereg.unet_qwk_p', locale)}</span>
                ）。
              </p>
              <p className="text-sm leading-relaxed text-fg-muted">
                因此不得宣称该干预在所有架构上都带来 QWK 提升；这条干预在预注册判据层面没有通过。
              </p>
            </CardContent>
          </Card>
        </Reveal>
      </Section>

      {/* 05 跨 run 相关性 */}
      <Section
        id="spearman"
        index="05"
        tier="sm"
        eyebrow="跨 run 相关性"
        title="Dice 是最弱的模型选择指标"
        description="与决策 QWK 的跨 run Spearman 相关性：dropout-ratio error 最强但方向为负，clDice 高于 Dice。"
      >
        <Reveal>
          <BarCompare
            ariaLabel="跨 run Spearman 相关性绝对值"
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
                note={numeric(item.id, locale) < 0 ? '方向为负' : '方向为正'}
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
        eyebrow="人类天花板"
        title="专家一致性决定模型 QWK 的参照上限"
        description="Meiboscore 是数据集自带的六轮专家分级参考标准，不是本项目实施的判读；六次判读合并后的平均 QWK 不能与单次人-人一致性比较。"
      >
        <Reveal>
          <QwkCeiling
            ariaLabel="专家一致性与天花板"
            ceilings={[
              { label: 'pairwise QWK', value: numeric('mgd.qwk_pairwise', locale), tone: 'accent' },
              { label: 'cross-rater QWK', value: numeric('mgd.qwk_cross_rater', locale), tone: 'accent' },
              { label: '专家一致性 ICC', value: numeric('mgd.icc', locale), tone: 'accent' },
              { label: '六轮判读平均', value: numeric('mgd.qwk_six_reading_mean', locale), tone: 'warn' },
              { label: '人-人天花板', value: numeric('mgd.human_ceiling', locale), tone: 'brand' },
              {
                label: '单标量通道上限（图像级）',
                value: numeric('mgd.qwk_ceiling_image', locale),
                tone: 'danger',
              },
            ]}
            reference={{ value: numeric('mgd.human_ceiling', locale), label: '人-人天花板' }}
          />
        </Reveal>
        <p className="mt-6 text-sm leading-relaxed text-fg-muted">
          单标量通道的信息上限（图像级{' '}
          <span className="label-num text-sm text-fg">{formatClaim('mgd.qwk_ceiling_image', locale)}</span>
          、患者级{' '}
          <span className="label-num text-sm text-fg">{formatClaim('mgd.qwk_ceiling_patient', locale)}</span>
          ）低于人-人天花板{' '}
          <span className="label-num text-sm text-fg">{formatClaim('mgd.human_ceiling', locale)}</span>
          。这说明「把掩膜做得更准」这条路径本身有上限，不能靠分割指标替代分级正确性。
        </p>
      </Section>

      {/* 07 外部零样本 */}
      <Section
        id="external"
        index="07"
        tier="sm"
        eyebrow="外部零样本"
        title="CAMG 外部队列：实例级检出几乎失效"
        description="外部队列不在训练分布内；Dice 的离散度远大于内部评测，实例级 F1 说明「检出几个腺体」这件事在外部几乎不成立。"
      >
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <ClaimStat id="data.camg_external_cases" locale={locale} note="外部验证集，非训练分布" />
          <ClaimStat
            id="mgd.external_camg_dice"
            locale={locale}
            tone="warn"
            note={`标准差 ${formatClaim('mgd.external_camg_dice_sd', locale)}，离散度远大于内部`}
          />
          <ClaimStat
            id="mgd.external_camg_hd95_px"
            locale={locale}
            tone="warn"
            note="单位是像素，未做物理标定"
          />
          <ClaimStat
            id="mgd.external_camg_instance_f1"
            locale={locale}
            tone="danger"
            note="实例级检出几乎失效"
          />
        </div>
      </Section>

      {/* 08 影像三层叠加对比器 */}
      <Section
        id="layers"
        index="08"
        tier="sm"
        eyebrow="影像三层"
        title="原图 / 腺体掩膜 / 眼睑掩膜"
        description="拖动滑块改变两层掩膜的不透明度，或在「叠加 / 原图 / 掩膜」之间切换；影像层全部来自公开数据集，落地文件的哈希与源文件哈希不同。"
      >
        <Reveal>
          <LayerComparator stems={stems} />
        </Reveal>
      </Section>

      {/* 09 相关图表 */}
      <Section
        id="figures"
        index="09"
        tier="sm"
        eyebrow="相关图表"
        title="睑板腺篇与临床工作流设想"
        description="定性对比图给出四类案例；翻转率曲线说明翻转率是决策层面的指标，与 Dice 不同源。临床工作流图是方法学设想，不是已实施的部署。"
      >
        <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" step={0.06}>
          {related.map((figure) => (
            <StaggerItem key={figure.id}>
              <FigureCard
                src={figure.src}
                alt={figure.alt[locale]}
                title={figure.title[locale]}
                caption={figure.caption[locale]}
                source={figure.source}
                pdfHref={figure.pdf}
              />
            </StaggerItem>
          ))}
        </Stagger>
      </Section>
    </>
  );
}
