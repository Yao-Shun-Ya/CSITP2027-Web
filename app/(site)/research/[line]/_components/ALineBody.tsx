import type { ReactNode } from 'react';
import { SilentFailureGlyph } from '@/components/art/glyphs';
import { Stamp } from '@/components/dossier';
import { Section } from '@/components/layout/Section';
import { Reveal } from '@/components/motion/Reveal';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { FigureCard } from '@/components/sections/FigureCard';
import { ReversalCard } from '@/components/sections/ReversalCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarCompare } from '@/components/viz/BarCompare';
import { DataTable } from '@/components/viz/DataTable';
import { ScatterPlot } from '@/components/viz/ScatterPlot';
import { Waterfall } from '@/components/viz/Waterfall';
import type { VizTone } from '@/components/viz/shared';
import { getFigures, getReversals, type Figure } from '@/lib/content';
import { formatClaim, getClaim } from '@/lib/claims';
import type { Locale } from '@/lib/i18n/config';
import { ClaimNumber, ClaimStat, StatCell } from '../../_components/ClaimStat';
import { LeadChapter } from '../../_components/LeadChapter';

const REVERSAL_TONES: readonly VizTone[] = ['brand', 'accent', 'warn', 'danger'];

/** 六个检查点与四家族：只放模型名与家族，AUROC 无对应 claim 故不放数值。 */
const CHECKPOINTS = [
  { model: 'MedGemma-4B', family: 'MedGemma', role: '开源检查点' },
  { model: 'MedGemma-1.5', family: 'MedGemma', role: '开源检查点' },
  { model: 'InternVL3.5-8B', family: 'InternVL', role: '开源检查点' },
  { model: 'Qwen3-VL-8B', family: 'Qwen', role: '开源检查点' },
  { model: 'Qwen2.5-VL-7B', family: 'Qwen', role: '开源检查点' },
  { model: 'CheXagent-8B', family: 'CheXagent', role: '开源检查点' },
] as const;

const LEDGER_STEPS = [
  { id: 'calls.six_model_matrix', deltaFrom: 'calls.six_model_matrix' },
  { id: 'calls.six_plus_seventh', deltaFrom: 'calls.llava_med_seventh' },
  { id: 'calls.stage41_census', deltaFrom: 'calls.second_inference' },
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

export interface ALineBodyProps {
  locale: Locale;
}

export async function ALineBody({ locale }: ALineBodyProps): Promise<ReactNode> {
  const [reversals, figures] = await Promise.all([getReversals(), getFigures('main')]);

  const mainFigures: Figure[] = MAIN_FIGURE_IDS.map((id) => figures.find((item) => item.id === id)).filter(
    (item): item is Figure => item !== undefined,
  );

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

  const geometryRows = GEOMETRY_ROWS.map((row) => ({
    edge: formatClaim(row.edge, locale),
    internvl: formatClaim(row.internvl, locale),
    qwen3: formatClaim(row.qwen3, locale),
  }));

  return (
    <>
      {/* 01 主矩阵：首章用 LeadChapter，标题下 40px 就是数字格，不再空一屏 */}
      <LeadChapter
        id="matrix"
        index="01"
        eyebrow="主矩阵"
        title="六个检查点，四个家族"
        description="主矩阵只覆盖 CXR 方向的六个开源检查点，四个家族各自独立；矩阵之外还有两个容易被并进来的数字。"
        className="mt-8"
      >
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <ClaimStat id="model.checkpoints" locale={locale} note="仅指 CXR 主矩阵" />
          <ClaimStat
            id="model.families"
            locale={locale}
            note="MedGemma 与 Qwen 各两席，InternVL、CheXagent 各一席"
          />
          <ClaimStat
            id="model.crossmodal_checkpoints"
            locale={locale}
            tone="accent"
            note="三个本地检查点加一个中继，不是六个"
          />
          <StatCell label="clean 宏 AUROC 区间" note="上界仍低于监督基线">
            <p className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="label-num text-2xl font-semibold text-warn">
                {formatClaim('model.clean_macro_auroc_min', locale)}
              </span>
              <span aria-hidden="true" className="text-fg-subtle">
                –
              </span>
              <span className="label-num text-2xl font-semibold text-warn">
                {formatClaim('model.clean_macro_auroc_max', locale)}
              </span>
            </p>
          </StatCell>
        </div>

        <Reveal className="mt-6">
          <DataTable
            caption="主矩阵检查点与家族分布（六个开源检查点）"
            columns={[
              { key: 'model', label: '模型' },
              { key: 'family', label: '家族' },
              { key: 'role', label: '在矩阵中的角色' },
            ]}
            rows={CHECKPOINTS.map((row) => ({ ...row }))}
          />
        </Reveal>
        <p className="mt-4 text-sm leading-relaxed text-fg-muted">
          第七模型 LLaVA-Med 只做报告生成，不参与模式合规矩阵；跨模态复制覆盖{' '}
          <ClaimNumber id="model.crossmodal_checkpoints" locale={locale} size="sm" />
          （<ClaimNumber id="model.crossmodal_local_checkpoints" locale={locale} size="sm" />
          ，另加一个中继）。
        </p>
      </LeadChapter>

      {/* 02 三层数据 */}
      <Section
        id="datasets"
        index="02"
        tier="sm"
        eyebrow="三层数据"
        title="NIH / PadChest / Open-i 各承担一个反转"
        description="NIH 做退化网格，PadChest 做响应性反转，Open-i 做零模型反转；三层规模不同，不能互相换算。"
      >
        <Reveal>
          <BarCompare
            ariaLabel="三层数据集的研究数"
            unit="例"
            data={[
              { label: 'NIH ChestX-ray14', value: numeric('data.nih_chestxray14_studies', locale), tone: 'brand' },
              { label: 'PadChest 跨院', value: numeric('data.padchest_studies', locale), tone: 'accent' },
              { label: 'Open-i 报告生成', value: numeric('data.openi_studies', locale), tone: 'data-3' },
            ]}
          />
        </Reveal>
      </Section>

      {/* 03 调用台账 */}
      <Section
        id="ledger"
        index="03"
        tier="sm"
        eyebrow="调用台账"
        title="逐级展开：交付单元数与请求数必须分列"
        description="每一级同时给累计值与增量。只报其中一个，就会把「做了多少」说错一个量级。"
      >
        <Reveal>
          <Waterfall steps={ledger} unit="次" ariaLabel="A 线调用台账瀑布" />
        </Reveal>
      </Section>

      {/* 04 四个反转 */}
      <Section
        id="reversals"
        index="04"
        tier="sm"
        eyebrow="四个反转"
        title="四个结论，与检查之后的结论"
        description="两项全六模型验证、两项仅部分检查点验证——不得声称四项全部复制。"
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
                  value: item.value,
                  unit: item.unit[locale].length > 0 ? item.unit[locale] : undefined,
                }))}
                tone={REVERSAL_TONES[index % REVERSAL_TONES.length] ?? 'brand'}
                index={index}
              />
            </StaggerItem>
          ))}
        </Stagger>
        <p className="mt-6 font-mono text-xs leading-relaxed text-fg-subtle">
          出处：{reversals[0]?.source ?? ''}
        </p>
      </Section>

      {/* 05 静默失败象限 */}
      <Section
        id="silent-failure"
        index="05"
        tier="sm"
        eyebrow="静默失败象限"
        title="损伤大而几乎不被察觉"
        description="噪声与分辨率造成的损伤相当，但模型自身「察觉」退化的 marker 触发率相差两个数量级——落在左下角的就是静默失败。"
      >
        <Reveal>
          <ScatterPlot
            ariaLabel="静默失败象限散点图"
            xLabel="marker 触发率（%）"
            yLabel="损伤 Δ 阳性召回（pp）"
            series={[
              {
                label: '退化条件',
                tone: 'brand',
                points: [
                  {
                    x: numeric('silent.noise_marker_rate_pct', locale),
                    y: numeric('silent.noise_damage_pp', locale),
                    label: '噪声',
                  },
                  {
                    x: numeric('silent.resolution_marker_rate_pct', locale),
                    y: numeric('silent.resolution_damage_pp', locale),
                    label: '分辨率',
                  },
                ],
              },
            ]}
            referenceLines={[
              {
                axis: 'x',
                value: numeric('silent.noise_marker_rate_pct', locale),
                label: '噪声触发率',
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
                  <CardTitle>噪声</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-1">
                <ClaimNumber id="silent.noise_damage_pp" locale={locale} size="lg" />
                <p className="text-xs leading-relaxed text-fg-muted">
                  触发率仅 <ClaimNumber id="silent.noise_marker_rate_pct" locale={locale} size="sm" />
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>分辨率</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-1">
                <ClaimNumber id="silent.resolution_damage_pp" locale={locale} size="lg" />
                <p className="text-xs leading-relaxed text-fg-muted">
                  触发率 <ClaimNumber id="silent.resolution_marker_rate_pct" locale={locale} size="sm" />
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>两者触发率倍数差</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-1">
                <ClaimNumber id="silent.marker_rate_ratio" locale={locale} size="lg" tone="warn" />
                <p className="text-xs leading-relaxed text-fg-muted">损伤接近，察觉程度差两个数量级</p>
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
        eyebrow="读出探针 vs 零样本提示"
        title="标签信息在表征里，零样本读不出来"
        description="冻结视觉塔加逻辑回归探针的宏 AUROC 明显高于零样本提示读出；两种读出的排序并不一致，不能当降序抄。"
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <Reveal>
            <Card>
              <CardHeader>
                <CardTitle>冻结编码器探针</CardTitle>
                <p className="text-sm leading-relaxed text-fg-muted">患者分组五折交叉验证</p>
              </CardHeader>
              <CardContent>
                <BarCompare
                  ariaLabel="探针宏 AUROC"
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
                <CardTitle>零样本提示读出</CardTitle>
                <p className="text-sm leading-relaxed text-fg-muted">同一模型，不训练探针</p>
              </CardHeader>
              <CardContent>
                <BarCompare
                  ariaLabel="零样本提示读出宏 AUROC"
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
          监督基线 DenseNet-121 为{' '}
          <span className="label-num text-sm text-fg">
            {formatClaim('probe.densenet121_macro_auroc', locale)}
          </span>
          ，高于全部 VLM 提示读出（区间{' '}
          <span className="label-num text-sm text-fg">{formatClaim('probe.vlm_macro_auroc_lo', locale)}</span>–
          <span className="label-num text-sm text-fg">{formatClaim('probe.vlm_macro_auroc_hi', locale)}</span>）。
        </p>
      </Section>

      {/* 07 几何 sweep */}
      <Section
        id="geometry"
        index="07"
        tier="sm"
        eyebrow="几何 sweep"
        title="长边一变，噪声敏感度排序就翻转"
        description="长边取最小档时 InternVL3.5 更敏感，取最大档时 Qwen3-VL 更敏感；排序翻转发生在最大档，不在中间档。"
      >
        <Reveal>
          <DataTable
            caption={`几何 sweep 三档长边下的噪声 P1（两个模型 × 每档 ${formatClaim('data.geometry_images', locale)} NIH 图）`}
            columns={[
              { key: 'edge', label: '长边', align: 'right' },
              { key: 'internvl', label: 'InternVL3.5 噪声 P1', align: 'right' },
              { key: 'qwen3', label: 'Qwen3-VL 噪声 P1', align: 'right' },
            ]}
            rows={geometryRows}
            highlightRow={2}
          />
        </Reveal>
        <p className="mt-6 text-sm leading-relaxed text-fg-muted">
          几何对照共{' '}
          <span className="label-num text-sm text-fg">{formatClaim('calls.geometry_sweep', locale)}</span>
          ，在同样{' '}
          <span className="label-num text-sm text-fg">{formatClaim('data.geometry_images', locale)}</span>{' '}
          上进行。clean AUROC 区间：InternVL3.5{' '}
          <span className="label-num text-sm text-fg">
            {formatClaim('geometry.internvl_clean_auroc_lo', locale)}
          </span>
          –
          <span className="label-num text-sm text-fg">
            {formatClaim('geometry.internvl_clean_auroc_hi', locale)}
          </span>
          ，Qwen3-VL{' '}
          <span className="label-num text-sm text-fg">
            {formatClaim('geometry.qwen3_clean_auroc_lo', locale)}
          </span>
          –
          <span className="label-num text-sm text-fg">
            {formatClaim('geometry.qwen3_clean_auroc_hi', locale)}
          </span>
          。
        </p>
      </Section>

      {/* 08 阴性结果：裁决章只用 Stamp，不再和 Badge 混用 */}
      <Section
        id="negative"
        index="08"
        tier="sm"
        eyebrow="阴性结果"
        title="选择性信任框架未通过验证"
        description="按预声明的风险预算报告实际覆盖率，而不是报告「加入风险信号后看起来更好」；结论阴性、按原样公开。"
      >
        <Reveal>
          <Card className="border-danger">
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Stamp label="未通过验证" tone="negative" />
                <span className="text-xs text-fg-subtle">按原样公开 · 不弱化为「部分有效」</span>
              </div>
              <CardTitle>覆盖率上界与误差排序增益都不支持自动判读</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
                <ClaimStat id="selective.risk_budget_pct" locale={locale} />
                <ClaimStat
                  id="selective.coverage_at_5pct_risk_max_pct"
                  locale={locale}
                  tone="danger"
                  note="风险预算内的覆盖率上界"
                />
                <ClaimStat
                  id="selective.composite_auroc_gain_max"
                  locale={locale}
                  note="复合风险信号对误差排序的 AUROC 增益上界"
                />
              </div>
              <p className="text-sm leading-relaxed text-fg">
                这条结论必须和四个反转一起读：反转说明「只报一个指标会被反转」，阴性结果说明「补齐前置条件之后，
                框架本身仍然不成立」。两者不互相抵消。
              </p>
              <p className="font-mono text-xs leading-relaxed text-fg-subtle">
                出处：{getClaim('selective.coverage_at_5pct_risk_max_pct', locale).source}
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
        eyebrow="相关图表"
        title="主论文七张图"
        description="每张图都给出图注与出处；点击可放大，PDF 版本可下载。"
      >
        <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" step={0.06}>
          {mainFigures.map((figure) => (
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
