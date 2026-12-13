import type { ReactNode } from 'react';
import { GridBackdrop } from '@/components/art/GridBackdrop';
import { SilentFailureGlyph } from '@/components/art/glyphs';
import { Container } from '@/components/layout/Container';
import { Section } from '@/components/layout/Section';
import { Reveal } from '@/components/motion/Reveal';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { FigureCard } from '@/components/sections/FigureCard';
import { ReversalCard } from '@/components/sections/ReversalCard';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BarCompare } from '@/components/viz/BarCompare';
import { DataTable } from '@/components/viz/DataTable';
import { ScatterPlot } from '@/components/viz/ScatterPlot';
import { Waterfall } from '@/components/viz/Waterfall';
import type { VizTone } from '@/components/viz/shared';
import { getFigures, getReversals, type Figure } from '@/lib/content';
import { formatClaim, getClaim } from '@/lib/claims';
import type { Locale } from '@/lib/i18n/config';
import { SectionDivider } from '../../../_components/SectionDivider';
import { StatGrid } from '../../../_components/StatGrid';

const REVERSAL_TONES: readonly VizTone[] = ['brand', 'accent', 'warn', 'danger'];

/** 六个检查点与四家族：只放模型名与家族，AUROC 无对应 claim 故不放数值。 */
const CHECKPOINTS = [
  { model: 'MedGemma-4B', family: 'MedGemma', type: '开源检查点' },
  { model: 'MedGemma-1.5', family: 'MedGemma', type: '开源检查点' },
  { model: 'InternVL3.5-8B', family: 'InternVL', type: '开源检查点' },
  { model: 'Qwen3-VL-8B', family: 'Qwen', type: '开源检查点' },
  { model: 'Qwen2.5-VL-7B', family: 'Qwen', type: '开源检查点' },
  { model: 'CheXagent-8B', family: 'CheXagent', type: '开源检查点' },
  { model: 'LLaVA-Med', family: 'LLaVA', type: '仅报告生成（第七模型）' },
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
      <section className="relative isolate overflow-hidden py-16 sm:py-24">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <GridBackdrop showCrosshair />
        </div>
        <Container className="flex flex-col gap-6">
          <div className="flex max-w-3xl flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="label-num text-fg-subtle">卷 01-A</span>
              <span aria-hidden="true" className="h-px w-6 bg-rule" />
              <span className="eyebrow text-fg-subtle">研究总览的子卷 · 自成一份</span>
              <Badge variant="brand">A 线</Badge>
              <Badge variant="mono">{formatClaim('model.checkpoints', locale)}</Badge>
              <Badge variant="mono">{formatClaim('model.families', locale)}</Badge>
            </div>
            <h1 className="font-serif text-4xl leading-[1.25] font-bold text-fg">
              医学 VLM 评测的可识别性
            </h1>
            <p className="text-base leading-relaxed text-fg-muted sm:text-lg">
              把「模型不看图」「模型更鲁棒」「量化损害能力」这些结论逐一放回测量系统里检验。
              四项前置条件缺一不可，缺一条结论就会被反转。
            </p>
          </div>
        </Container>
      </section>

      <Container>
        <SectionDivider />
      </Container>

      {/* 六个检查点 / 四家族矩阵 */}
      <Container>
        <Section
          id="matrix"
          eyebrow="主矩阵"
          title="六个检查点，四家族"
          description="主矩阵只覆盖 CXR 方向的六个开源检查点。LLaVA-Med 是仅做报告生成的第七模型，不参与模式合规矩阵。跨模态复制另用四个检查点，不是六个。"
        >
          <Reveal>
            <DataTable
              caption="主矩阵检查点与家族分布"
              columns={[
                { key: 'model', label: '模型' },
                { key: 'family', label: '家族' },
                { key: 'type', label: '类型' },
              ]}
              rows={CHECKPOINTS.map((row) => ({ ...row }))}
            />
          </Reveal>
          <Reveal className="mt-6">
            <StatGrid
              cols={4}
              items={[
                {
                  label: '主矩阵检查点',
                  value: formatClaim('model.checkpoints', locale),
                  note: '仅指 CXR 主矩阵',
                },
                {
                  label: '模型家族',
                  value: formatClaim('model.families', locale),
                  note: 'MedGemma 2 + Qwen 2 + InternVL 1 + CheXagent 1',
                },
                {
                  label: '跨模态检查点',
                  value: formatClaim('model.crossmodal_checkpoints', locale),
                  note: `${formatClaim('model.crossmodal_local_checkpoints', locale)} + 1 个中继，不是六个`,
                  tone: 'accent',
                },
                {
                  label: 'clean 宏 AUROC',
                  value: `${formatClaim('model.clean_macro_auroc_min', locale)} – ${formatClaim('model.clean_macro_auroc_max', locale)}`,
                  note: '上界仍低于监督基线',
                  tone: 'warn',
                },
              ]}
            />
          </Reveal>
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 三层数据集 */}
      <Container>
        <Section
          id="datasets"
          eyebrow="三层数据"
          title="NIH / PadChest / Open-i"
          description="三层数据各自承担一个反转：NIH 做退化网格，PadChest 做响应性反转，Open-i 做零模型反转。三层规模不同，不能互相换算。"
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
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 调用台账 */}
      <Container>
        <Section
          id="ledger"
          eyebrow="调用台账"
          title="逐级展开：交付单元数与请求数必须分列"
          description="每一级都同时给累计值与增量。只报其中一个，就会把「做了多少」说错一个量级。"
        >
          <Reveal>
            <Waterfall steps={ledger} unit="次" ariaLabel="A 线调用台账瀑布" />
          </Reveal>
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 四个反转详解 */}
      <Container>
        <Section
          id="reversals"
          eyebrow="四个反转"
          title="完整版：读者会得出的结论，与检查之后的结论"
          description="每张卡都标明验证范围与出处。两项全六模型验证，两项部分检查点验证 —— 不得声称四项全部复制。"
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
          <Reveal className="mt-6">
            <p className="font-mono text-xs leading-relaxed text-fg-subtle">
              出处：{reversals[0]?.source ?? ''}
            </p>
          </Reveal>
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 静默失败象限 */}
      <Container>
        <Section
          id="silent-failure"
          eyebrow="静默失败象限"
          title="损伤大而几乎不被察觉"
          description="横轴是模型自己「察觉」退化的程度（marker 触发率），纵轴是退化造成的损伤（合并阳性召回相对干净条件的变化）。落在左下角的就是静默失败：损伤与分辨率退化相当，但触发率低两个数量级。"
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
          <Reveal className="mt-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <SilentFailureGlyph className="size-4 text-danger" />
                    <CardTitle>噪声</CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-1">
                  <p className="font-mono text-2xl font-bold text-fg tabular">
                    {formatClaim('silent.noise_damage_pp', locale)}
                  </p>
                  <CardDescription>
                    触发率仅 {formatClaim('silent.noise_marker_rate_pct', locale)}
                  </CardDescription>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>分辨率</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-1">
                  <p className="font-mono text-2xl font-bold text-fg tabular">
                    {formatClaim('silent.resolution_damage_pp', locale)}
                  </p>
                  <CardDescription>
                    触发率 {formatClaim('silent.resolution_marker_rate_pct', locale)}
                  </CardDescription>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle>两者触发率倍数差</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-1">
                  <p className="font-mono text-2xl font-bold text-warn tabular">
                    {formatClaim('silent.marker_rate_ratio', locale)}
                  </p>
                  <CardDescription>损伤接近，察觉程度差两个数量级</CardDescription>
                </CardContent>
              </Card>
            </div>
          </Reveal>
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 读出探针 vs 零样本 */}
      <Container>
        <Section
          id="probe"
          eyebrow="读出探针 vs 零样本提示"
          title="标签信息在表征里，但零样本读不出来"
          description="同一模型，冻结视觉塔加逻辑回归探针的宏 AUROC 明显高于零样本提示读出。探针与提示读出的排序并不一致，不能当作降序抄。"
        >
          <div className="grid gap-8 lg:grid-cols-2">
            <Reveal>
              <Card>
                <CardHeader>
                  <CardTitle>冻结编码器探针</CardTitle>
                  <CardDescription>患者分组五折交叉验证</CardDescription>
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
                  <CardDescription>同一模型，不训练探针</CardDescription>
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
          <Reveal className="mt-6">
            <p className="text-sm leading-relaxed text-fg-muted">
              监督基线 DenseNet-121 为 {formatClaim('probe.densenet121_macro_auroc', locale)}，高于全部 VLM 提示读出
              （区间 {formatClaim('probe.vlm_macro_auroc_lo', locale)}–{formatClaim('probe.vlm_macro_auroc_hi', locale)}）。
            </p>
          </Reveal>
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 几何 sweep 翻转 */}
      <Container>
        <Section
          id="geometry"
          eyebrow="几何 sweep"
          title="长边一变，噪声敏感度排序就翻转"
          description="三档长边下两个模型的噪声 P1 排序不同：512 处 InternVL3.5 更敏感，2,048 处 Qwen3-VL 更敏感。排序翻转发生在 2,048，不是 1,024。"
        >
          <Reveal>
            <DataTable
              caption="几何 sweep 三档长边下的噪声 P1（2 模型 × 400 幅 NIH 图）"
              columns={[
                { key: 'edge', label: '长边', align: 'right' },
                { key: 'internvl', label: 'InternVL3.5 噪声 P1', align: 'right' },
                { key: 'qwen3', label: 'Qwen3-VL 噪声 P1', align: 'right' },
              ]}
              rows={geometryRows}
              highlightRow={2}
            />
          </Reveal>
          <Reveal className="mt-6">
            <p className="text-sm leading-relaxed text-fg-muted">
              几何对照共 {formatClaim('calls.geometry_sweep', locale)}，在同样{' '}
              {formatClaim('data.geometry_images', locale)} 上进行。clean AUROC 区间：InternVL3.5{' '}
              {formatClaim('geometry.internvl_clean_auroc_lo', locale)}–
              {formatClaim('geometry.internvl_clean_auroc_hi', locale)}，Qwen3-VL{' '}
              {formatClaim('geometry.qwen3_clean_auroc_lo', locale)}–
              {formatClaim('geometry.qwen3_clean_auroc_hi', locale)}。
            </p>
          </Reveal>
        </Section>
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 阴性结果声明卡 */}
      <Container>
        <Section
          id="negative"
          eyebrow="阴性结果"
          title="选择性信任框架未通过验证"
          description="按预声明的风险预算报告实际覆盖率，而不是报告「加入风险信号后看起来更好」。结论是阴性的，按原样公开。"
        >
          <Reveal>
            <Card className="border-danger">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="danger">未通过验证</Badge>
                  <Badge variant="mono">风险预算 {formatClaim('selective.risk_budget_pct', locale)}</Badge>
                </div>
                <CardTitle>5% 风险预算下覆盖率最高仅 {formatClaim('selective.coverage_at_5pct_risk_max_pct', locale)}</CardTitle>
                <CardDescription>
                  复合风险信号对 finding 级误差排序改变甚微，AUROC 增益落在 confidence 的{' '}
                  {formatClaim('selective.composite_auroc_gain_max', locale)} 以内。框架不可用，不作为自动判读的依据。
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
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
      </Container>

      <Container>
        <SectionDivider />
      </Container>

      {/* 相关图表 */}
      <Container>
        <Section
          id="figures"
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
      </Container>
    </>
  );
}
