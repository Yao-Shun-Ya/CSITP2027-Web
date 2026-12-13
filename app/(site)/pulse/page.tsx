import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BarCompare } from '@/components/viz';
import { ProgressRing } from '@/components/ui/progress';
import { getTimeline } from '@/lib/content';
import { formatClaim } from '@/lib/claims';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { PresenceStream } from './_components/PresenceStream';
import { PulseTimeline, type PulseEvent } from './_components/PulseTimeline';
import { DossierCover, FolioLayout, Marginalia, MarginalNote, Trace } from '@/components/dossier';
import { getFolioByHref } from '@/lib/folio';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerDictionary();
  const title = t['pulse.title'];
  const description = t['pulse.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/pulse' },
    openGraph: {
      title,
      description,
      url: '/pulse',
      images: [`/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}&kicker=Pulse`],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

interface HeatEntry {
  path: string;
  views: number;
}

const HEAT_WINDOW_DAYS = 30;
const HEAT_LIMIT = 8;

/**
 * 数据库未初始化时（例如刚 clone、还没跑迁移）不能让整页 500：
 * 生态页的本质是"有则展示，无则空态"，不是硬依赖。
 */
async function readHeat(): Promise<HeatEntry[]> {
  try {
    const { getContentHeat } = await import('@/lib/server/repositories/analytics');
    const to = Date.now();
    const from = to - HEAT_WINDOW_DAYS * 24 * 60 * 60 * 1000;

    return getContentHeat({ from, to, limit: HEAT_LIMIT }).map((entry) => ({
      path: entry.path,
      views: entry.views,
    }));
  } catch {
    return [];
  }
}

export default async function PulsePage(): Promise<React.ReactElement> {
  const [locale, t, timeline, heat] = await Promise.all([
    getLocale(),
    getServerDictionary(),
    getTimeline(),
    readHeat(),
  ]);

  // 实验脉冲：把前期工作里可核实的节点单独拎出来，区别于申报时间线。
  const pulseEvents: PulseEvent[] = [
    {
      id: 'matrix',
      at: '前期工作',
      title: `六模型主矩阵完成 ${formatClaim('calls.six_model_matrix', locale)}`,
      detail: `含仅做报告生成的第七模型为 ${formatClaim('calls.six_plus_seventh', locale)}。`,
      tone: 'brand',
      pulse: true,
    },
    {
      id: 'crossmodal',
      at: '前期工作',
      title: `跨模态本地臂 ${formatClaim('calls.crossmodal_local', locale)}`,
      detail: '三个模态的本地检查点在同一契约段下跑完，prompt 只换解剖名词与标签集。',
      tone: 'accent',
    },
    {
      id: 'census',
      at: '前期工作',
      title: '分母普查：发现非均匀分母',
      detail: '逐文件核对分母后标出非均匀条目，其中一个含重复键；这正是"分母不可比"的实证。',
      tone: 'warn',
      pulse: true,
    },
    {
      id: 'negative',
      at: '前期工作',
      title: '阴性结果：选择性信任框架未通过验证',
      detail: '复合风险信号对 finding 级误差排序改变甚微，5% 风险预算下可用覆盖率最高仅个位数百分比。结论是框架未通过验证，按铁律必须报告。',
      tone: 'danger',
      pulse: true,
    },
    {
      id: 'verdict',
      at: '前期工作',
      title: 'MGD 预注册判据裁决：C1 FAIL / C2 PASS / C3 FAIL',
      detail: '训练前写死的三条判据，实测后两条未达标，H0 不被拒绝。这是一次阴性结果，不是一次失败。',
      tone: 'danger',
      pulse: true,
    },
    {
      id: 'release',
      at: '2026-11-24',
      title: 'cxr-selective-trust v9 归档 Zenodo',
      detail: `SHA256SUMS 逐文件一致；发布包 ${formatClaim('artifact.cxr_zenodo_mb', locale)}，不含影像与模型权重。`,
      tone: 'ok',
    },
    {
      id: 'gates',
      at: '近期',
      title: `MGD 质量门禁 ${formatClaim('artifact.mgd_quality_gates', locale)} 道全部通过`,
      detail: `检查项 ${formatClaim('artifact.mgd_quality_checks', locale)}；单元测试 ${formatClaim('artifact.mgd_tests_passed', locale)} 通过、${formatClaim('artifact.mgd_tests_skipped', locale)} 跳过。`,
      tone: 'ok',
    },
  ];

  const doneCount = timeline.filter((item) => item.status === 'done').length;
  const progressPercent = timeline.length === 0 ? 0 : Math.round((doneCount / timeline.length) * 100);

  const nextSteps = timeline.filter((item) => item.status === 'planned').slice(0, 4);

  const folio = getFolioByHref('/pulse');
  const toc = [
    { id: 's1', label: t['pulse.title'] },
    { id: 's2', label: '投稿排期' },
  ];

  const aside = (
    <Marginalia title="边注">
      <MarginalNote term="独立性">本卷自成一份，不依赖其他卷。</MarginalNote>
      <MarginalNote term="要点">数据库未初始化时显示空态，不整页报错。</MarginalNote>
      <MarginalNote term="口径">页面上的数字全部经 <code className="label-num">lib/claims</code> 输出，并带出处。</MarginalNote>
    </Marginalia>
  );

  return (
      <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
        <div className="flex flex-col gap-2 pt-8">
          <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['pulse.title'] }]} />
          {folio === undefined ? null : <DossierCover folio={folio} />}
        </div>

        <Section index="01" id="s1" eyebrow={t['nav.pulse']} title={t['pulse.title']} description={t['pulse.subtitle']}>
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-6 lg:col-span-5">
              <PresenceStream
                labels={{
                  online: t['pulse.online'],
                  events: t['pulse.events'],
                  connecting: t['pulse.stream.connecting'],
                  connected: t['pulse.stream.connected'],
                  retry: t['pulse.stream.retry'],
                  empty: t['pulse.empty'],
                  source: t['pulse.source'],
                  unavailable: '实时连接不可用',
                }}
              />

              <Card>
                <CardHeader>
                  <CardTitle>{t['pulse.milestones']}</CardTitle>
                  <CardDescription>
                    {doneCount} / {timeline.length} 个节点已完成
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex items-center gap-6">
                  <ProgressRing value={progressPercent} label={t['pulse.milestones']} tone="brand" size={96} />
                  <ul className="flex flex-col gap-2">
                    {nextSteps.map((item) => (
                      <li key={item.id} className="flex items-baseline gap-2">
                        <span className="font-mono text-xs text-fg-subtle tabular">{item.date}</span>
                        <span className="text-sm text-fg-muted">{item.title[locale]}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>

            <div className="flex flex-col gap-6 lg:col-span-7">
              <Trace
                values={pulseEvents.map((event) => (event.pulse === true ? 1 : 0.28))}
                label="实验脉冲走线"
              />

              <Card>
                <CardHeader>
                  <CardTitle>{t['pulse.experiments']}</CardTitle>
                  <CardDescription>前期工作里可核实的节点，含阴性结果。</CardDescription>
                </CardHeader>
                <CardContent>
                  <PulseTimeline
                    events={pulseEvents}
                    ariaLabel={t['pulse.experiments']}
                    expandLabel={t['common.expand']}
                    collapseLabel={t['common.collapse']}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>内容热度</CardTitle>
                  <CardDescription>近 30 天访问量最高的页面。</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  {heat.length === 0 ? (
                    <p className="text-sm text-fg-muted">
                      还没有埋点数据。数据库初始化并开始接收访问后，这里会显示页面热度。
                    </p>
                  ) : (
                    <BarCompare
                      data={heat.map((entry) => ({ label: entry.path, value: entry.views, tone: 'brand' as const }))}
                      ariaLabel="近 30 天页面访问量"
                    />
                  )}
                  <p className="flex items-center gap-2 text-xs text-fg-subtle">
                    <Badge variant="outline">口径</Badge>
                    只统计同源 GET 页面访问；不落明文 IP，只存哈希。
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </Section>

        <Section index="02" id="s2" eyebrow="下一步" title="投稿排期" description="目标刊为拟投计划，不是已确定的投稿。">
          <div className="grid gap-6 lg:grid-cols-4">
            {nextSteps.map((item) => (
              <Card key={item.id}>
                <CardHeader>
                  <span className="font-mono text-xs text-fg-subtle tabular">{item.date}</span>
                  <CardTitle className="text-base">{item.title[locale]}</CardTitle>
                  <CardDescription>{item.description[locale]}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
          <p className="mt-6 text-sm text-fg-muted">
            已完成节点 {doneCount} 个；全臂交付唯一 cell {formatClaim('calls.delivered_cells', locale)}，
            已知请求 {formatClaim('calls.known_requests_lower_bound', locale)}（下界）。
          </p>
        </Section>
    </FolioLayout>
  );
}
