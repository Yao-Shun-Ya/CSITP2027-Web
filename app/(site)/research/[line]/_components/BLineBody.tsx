import type { ReactNode } from 'react';
import { GridBackdrop } from '@/components/art/GridBackdrop';
import { QwkGlyph } from '@/components/art/glyphs';
import { Container } from '@/components/layout/Container';
import { Section } from '@/components/layout/Section';
import { Reveal } from '@/components/motion/Reveal';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { FigureCard } from '@/components/sections/FigureCard';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BarCompare } from '@/components/viz/BarCompare';
import { DataTable } from '@/components/viz/DataTable';
import { QwkCeiling } from '@/components/viz/QwkCeiling';
import { getFigures, type Figure } from '@/lib/content';
import { formatClaim, getClaim, type ClaimId } from '@/lib/claims';
import type { Locale } from '@/lib/i18n/config';
import { SectionDivider } from '../../../_components/SectionDivider';
import { StatGrid } from '../../../_components/StatGrid';
import { LayerComparator, type LayerStem } from './LayerComparator';
import layerManifest from '@/public/data/manifest.json';

const ARCHITECTURES = [
  { key: 'mgdformer', label: 'MGD-Former', dice: 'mgd.dice_mgdformer', hd95: 'mgd.hd95_mgdformer_px' },
  { key: 'segresnet', label: 'SegResNet', dice: 'mgd.dice_segresnet', hd95: 'mgd.hd95_segresnet_px' },
  { key: 'attentionunet', label: 'AttentionUNet', dice: 'mgd.dice_attentionunet', hd95: 'mgd.hd95_attentionunet_px' },
  { key: 'unet', label: 'UNet', dice: 'mgd.dice_unet', hd95: 'mgd.hd95_unet_px' },
] as const;

/** 预注册判据：阈值、实测与裁决三者必须同屏，缺一个就可能被读成「基本通过」。 */
const PREREG_CRITERIA = [
  {
    code: 'C1',
    criterion: '决策 QWK 提升 Δ ≥ 0.030 且患者级配对 bootstrap 95% 置信区间不含 0',
    threshold: 'prereg.c1_min_delta_qwk',
    observed: 'prereg.c1_observed_delta_qwk',
    detail: 'prereg.c1_ci_lo',
    detail2: 'prereg.c1_ci_hi',
    verdict: 'fail',
  },
  {
    code: 'C2',
    criterion: 'Dice 下降不超过 0.005',
    threshold: 'prereg.c2_max_dice_drop',
    observed: 'prereg.c2_observed_dice_delta',
    verdict: 'pass',
  },
  {
    code: 'C3',
    criterion: 'flip 率下降至少 5 pp',
    threshold: 'prereg.c3_min_flip_drop_pp',
    observed: 'prereg.c3_observed_flip_pp',
    verdict: 'fail',
  },
] as const;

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

  return (
    <>
      <section className="relative isolate overflow-hidden py-16 sm:py-24">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <GridBackdrop showCrosshair />
        </div>
        <Container className="flex flex-col gap-6">
          <div className="flex max-w-3xl flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="label-num text-fg-subtle">卷 01-B</span>
              <span aria-hidden="true" className="h-px w-6 bg-rule" />
              <span className="eyebrow text-fg-subtle">研究总览的子卷 · 自成一份</span>
              <Badge variant="accent">B 线</Badge>
              <Badge variant="warn">阴性结果</Badge>
              <Badge variant="mono">{formatClaim('mgd.independent_runs', locale)}</Badge>
            </div>
            <h1 className="font-serif text-4xl leading-[1.25] font-bold text-fg">
              睑板腺分割的决策对齐评测
            </h1>
            <p className="text-base leading-relaxed text-fg-muted sm:text-lg">
              把分割指标与临床分级正确性解耦，用受控误差注入、指标审计与预注册训练干预检验
              「分割更好是否等于分级更准」。结论是阴性的：H0 不被拒绝。
            </p>
          </div>
        </Container>
      </section>

      <Container>
        <SectionDivider />
      </Container>

      {/* MGD-1K 数据集画像 */}
      <Container>
        <Section
          id="dataset"
          eyebrow="MGD-1K"
          title="数据集画像"
          description="公开标称规模与去重后规模不同；患者编号数是全篇最未核实的假设，文档标称值与去重所得相差 18，论文无法核实该差异。"
        >
          <StatGrid
            cols={4}
            items={[
              {
                label: '公开影像',
                value: formatClaim('data.mgd1k_public_images', locale),
                note: '数据集标称规模',
              },
              {
                label: '去重后病例',
                value: formatClaim('data.mgd1k_dedup_cases', locale),
                note: '按数值研究编号去重',
                tone: 'accent',
              },
              {
                label: '去重患者编号',
                value: formatClaim('data.mgd1k_patients', locale),
                note: `文档标称 ${formatClaim('data.mgd1k_doc_subjects', locale)}，差异无法核实`,
                tone: 'warn',
              },
              {
                label: '专家分级轮数',
                value: formatClaim('mgd.reader_rounds', locale),
                note: `${formatClaim('mgd.readers', locale)}，数据集自带参考标准`,
                tone: 'info',
              },
            ]}
          />
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 实验设计 */}
      <Container>
        <Section
          id="design"
          eyebrow="实验设计"
          title="40 次独立训练的统一配方"
          description="患者级划分避免同患者跨折泄漏。配方在训练前固定，预注册判据在代码里硬编码，结果出来之后不再修改。"
        >
          <Reveal>
            <DataTable
              caption="训练与评测配方（40 次独立训练共用）"
              columns={[
                { key: 'item', label: '项目' },
                { key: 'value', label: '取值', align: 'right' },
              ]}
              rows={[
                { item: '折数 × 种子 × 架构', value: `${formatClaim('mgd.folds', locale)} × ${formatClaim('mgd.seeds', locale)} × ${formatClaim('mgd.architectures', locale)}` },
                { item: '独立训练次数', value: formatClaim('mgd.independent_runs', locale) },
                { item: '训练轮数', value: formatClaim('mgd.epochs', locale) },
                { item: '学习率', value: formatClaim('mgd.learning_rate', locale) },
                { item: '批大小', value: formatClaim('mgd.batch_size', locale) },
                { item: 'EMA 衰减', value: formatClaim('mgd.ema_decay', locale) },
                { item: '训练分块', value: formatClaim('mgd.patch_size', locale) },
                { item: '测试时增强', value: formatClaim('mgd.tta_views', locale) },
                { item: '合计时长', value: formatClaim('mgd.total_train_hours', locale) },
                { item: 'GPU', value: `${formatClaim('hardware.gpu_model', locale)} ${formatClaim('hardware.gpu_vram_gb', locale)}` },
                { item: 'CPU', value: formatClaim('hardware.cpu_model', locale) },
                { item: '内存', value: `${formatClaim('hardware.ram_gb', locale)} ${formatClaim('hardware.ram_spec', locale)}` },
              ]}
            />
          </Reveal>
          <Reveal className="mt-6">
            <p className="text-sm leading-relaxed text-fg-muted">
              患者级划分图像数为 {formatClaim('mgd.split_images', locale)}，患者数为{' '}
              {formatClaim('mgd.split_patients', locale)}（训练 / 验证 / 测试）。
            </p>
          </Reveal>
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 四架构主结果 */}
      <Container>
        <Section
          id="results"
          eyebrow="四架构主结果"
          title="Dice 最高不等于决策最优"
          description="Dice 与 HD95 是分割层面的指标。HD95 单位是像素，未做物理标定，不能读成毫米。"
        >
          <div className="grid gap-8 lg:grid-cols-2">
            <Reveal>
              <Card>
                <CardHeader>
                  <CardTitle>患者级 Dice</CardTitle>
                  <CardDescription>四架构，40 次训练</CardDescription>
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
                  <CardDescription>掩膜完美、切点在同一数据上拟合到最优时的信息上限</CardDescription>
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
                { key: 'hd95', label: '患者级 HD95', align: 'right', unit: 'px' },
              ]}
              rows={diceRows}
              highlightRow={0}
            />
          </Reveal>
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 预注册判据裁决 */}
      <Container>
        <Section
          id="verdict"
          eyebrow={formatClaim('prereg.bootstrap_resamples', locale)}
          title="预注册判据裁决：C1 FAIL / C2 PASS / C3 FAIL"
          description="判据在训练前声明并在代码中硬编码，结果出来之后不再修改。三条判据的裁决必须一起读：只读 C2 会得出「干预有效」的相反结论。"
        >
          <Stagger className="grid gap-4 lg:grid-cols-3" step={0.08}>
            {PREREG_CRITERIA.map((item) => {
              const passed = item.verdict === 'pass';
              return (
                <StaggerItem key={item.code}>
                  <Card className={passed ? 'border-ok' : 'border-danger'}>
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="mono">{item.code}</Badge>
                        <Badge variant={passed ? 'ok' : 'danger'}>{passed ? 'PASS' : 'FAIL'}</Badge>
                      </div>
                      <CardTitle>判据</CardTitle>
                      <CardDescription>{item.criterion}</CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-3">
                      <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                        <span className="text-xs text-fg-subtle">阈值</span>
                        <span className="font-mono text-sm text-fg tabular">
                          {formatClaim(item.threshold, locale)}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-3 border-b border-line pb-2">
                        <span className="text-xs text-fg-subtle">实测</span>
                        <span
                          className={`font-mono text-sm tabular ${passed ? 'text-ok' : 'text-danger'}`}
                        >
                          {formatClaim(item.observed, locale)}
                        </span>
                      </div>
                      {'detail' in item && item.detail !== undefined ? (
                        <p className="text-xs leading-relaxed text-fg-muted">
                          置信区间 [{formatClaim(item.detail, locale)},{' '}
                          {formatClaim(item.detail2, locale)}]，含 0。
                        </p>
                      ) : null}
                      <p className="text-xs leading-relaxed text-fg-subtle">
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
                  <Badge variant="danger">结论</Badge>
                  <Badge variant="mono">H0 不被拒绝</Badge>
                </div>
                <CardTitle>决策对齐训练干预未通过预注册判据</CardTitle>
                <CardDescription>
                  C1 实测 ΔQWK 为 {formatClaim('prereg.c1_observed_delta_qwk', locale)}，未达阈值且置信区间含 0；
                  C3 实测 flip 率仅下降 {formatClaim('prereg.c3_observed_flip_pp', locale)}，未达阈值。
                  margin-hinge 组 flip 率为 {formatClaim('prereg.c3_observed_flip_rate_pct', locale)}。
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <p className="text-sm leading-relaxed text-fg">
                  QWK 增益只在 UNet 上显著（{formatClaim('prereg.unet_qwk_gain', locale)}，置信区间 [
                  {formatClaim('prereg.unet_qwk_ci_lo', locale)}, {formatClaim('prereg.unet_qwk_ci_hi', locale)}]，p ={' '}
                  {formatClaim('prereg.unet_qwk_p', locale)}）。SegResNet 上 p ={' '}
                  {formatClaim('prereg.segresnet_qwk_p', locale)}，AttentionUNet 上 p ={' '}
                  {formatClaim('prereg.attentionunet_qwk_p', locale)}，均无差异。
                </p>
                <p className="text-sm leading-relaxed text-fg-muted">
                  因此不得宣称该干预在所有架构上都带来 QWK 提升；这条干预在预注册判据层面没有通过。
                </p>
              </CardContent>
            </Card>
          </Reveal>
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 跨 run 相关性 */}
      <Container>
        <Section
          id="spearman"
          eyebrow="跨 run 相关性"
          title="Dice 是最弱的模型选择指标"
          description="与决策 QWK 的跨 run Spearman 相关性：dropout-ratio error 最强但方向为负，clDice 高于 Dice。"
        >
          <Reveal>
            <BarCompare
              ariaLabel="跨 run Spearman 相关性"
              decimals={2}
              data={SPEARMAN.map((item) => ({
                label: item.label,
                value: Math.abs(numeric(item.id, locale)),
                tone: item.tone,
              }))}
            />
          </Reveal>
          <Reveal className="mt-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {SPEARMAN.map((item) => {
                const value = numeric(item.id, locale);
                return (
                  <Card key={item.id}>
                    <CardHeader>
                      <CardTitle>{item.label}</CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col gap-1">
                      <p className={`font-mono text-2xl font-bold tabular ${value < 0 ? 'text-danger' : 'text-ok'}`}>
                        {formatClaim(item.id, locale)}
                      </p>
                      <CardDescription>{value < 0 ? '方向为负' : '方向为正'}</CardDescription>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </Reveal>
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 人类天花板 */}
      <Container>
        <Section
          id="ceiling"
          eyebrow="人类天花板"
          title="专家一致性决定模型 QWK 的参照上限"
          description="Meiboscore 是数据集自带的 6 轮专家分级参考标准，不是本项目实施的判读。6 次判读合并后的平均 QWK 不能与单次人-人一致性比较。"
        >
          <Reveal>
            <QwkCeiling
              ariaLabel="专家一致性与天花板"
              ceilings={[
                { label: 'pairwise QWK', value: numeric('mgd.qwk_pairwise', locale), tone: 'accent' },
                { label: 'cross-rater QWK', value: numeric('mgd.qwk_cross_rater', locale), tone: 'accent' },
                { label: '专家一致性 ICC', value: numeric('mgd.icc', locale), tone: 'accent' },
                { label: '6 次判读平均', value: numeric('mgd.qwk_six_reading_mean', locale), tone: 'warn' },
                { label: '人-人天花板', value: numeric('mgd.human_ceiling', locale), tone: 'brand' },
                { label: '单标量通道上限（图像级）', value: numeric('mgd.qwk_ceiling_image', locale), tone: 'danger' },
              ]}
              reference={{
                value: numeric('mgd.human_ceiling', locale),
                label: '人-人天花板',
              }}
            />
          </Reveal>
          <Reveal className="mt-6">
            <p className="text-sm leading-relaxed text-fg-muted">
              单标量通道的信息上限（图像级 {formatClaim('mgd.qwk_ceiling_image', locale)}、患者级{' '}
              {formatClaim('mgd.qwk_ceiling_patient', locale)}）低于人-人天花板{' '}
              {formatClaim('mgd.human_ceiling', locale)}。这说明「把掩膜做得更准」这条路径本身有上限，
              不能靠分割指标替代分级正确性。
            </p>
          </Reveal>
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 外部零样本 CAMG */}
      <Container>
        <Section
          id="external"
          eyebrow="外部零样本"
          title="CAMG 外部队列：实例级检出几乎失效"
          description="外部队列不在训练分布内。Dice 的离散度远大于内部评测，实例级 F1 说明「检出几个腺体」这件事在外部几乎不成立。"
        >
          <StatGrid
            cols={4}
            items={[
              {
                label: '外部病例',
                value: formatClaim('data.camg_external_cases', locale),
                note: '外部验证集，非训练分布',
              },
              {
                label: 'Dice',
                value: formatClaim('mgd.external_camg_dice', locale),
                note: `标准差 ${formatClaim('mgd.external_camg_dice_sd', locale)}，离散度远大于内部`,
                tone: 'warn',
              },
              {
                label: 'HD95',
                value: formatClaim('mgd.external_camg_hd95_px', locale),
                note: '单位是像素，未做物理标定',
                tone: 'warn',
              },
              {
                label: '实例 F1',
                value: formatClaim('mgd.external_camg_instance_f1', locale),
                note: '实例级检出几乎失效',
                tone: 'danger',
              },
            ]}
          />
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 影像三层叠加对比器 */}
      <Container>
        <Section
          id="layers"
          eyebrow="影像三层"
          title="原图 / 腺体掩膜 / 眼睑掩膜"
          description="拖动滑块改变两层掩膜的不透明度，或在「叠加 / 原图 / 掩膜」之间切换。影像层全部来自公开数据集，落地文件的哈希与源文件哈希不同。"
        >
          <Reveal>
            <LayerComparator stems={stems} />
          </Reveal>
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 相关图表 */}
      <Container>
        <Section
          id="figures"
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
      </Container>
    </>
  );
}
