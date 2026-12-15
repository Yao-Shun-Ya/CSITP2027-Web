import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BarCompare } from '@/components/viz/BarCompare';
import { ProgressRing } from '@/components/ui/progress';
import { getTimeline } from '@/lib/content';
import { claimContext, formatClaim } from '@/lib/claims';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';
import { PresenceStream } from './_components/PresenceStream';
import { PulseTimeline, type PulseEvent, type PulseTone } from './_components/PulseTimeline';
import { DossierCover } from '@/components/dossier/DossierCover';
import { FolioLayout } from '@/components/dossier/FolioLayout';
import { Marginalia, MarginalNote } from '@/components/dossier/Marginalia';
import { Trace } from '@/components/dossier/Trace';
import { getFolioByHref } from '@/lib/folio';
import type { Locale } from '@/lib/i18n/config';

export const dynamic = 'force-dynamic';

interface CopyEntry {
  zh: string;
  en: string;
}

/**
 * 页面内的新增文案（中英双份）。
 * 只在本页使用、不需要复用的文案就近放在这里；需要跨页复用的文案由负责人统一收进 messages/。
 * `{done}` `{total}` `{seconds}` 等是占位符，数字由组件或 claims 填，页面不写死。
 */
const COPY = {
  liveTitle: { zh: '实时数据', en: 'Live data' },
  liveDescription: {
    zh: '这一页的实时数字由本站自己的 SSE 数据流推送：有数据就显示，没数据就写「暂无」，刷新页面不会变出别的数字。',
    en: 'The live numbers on this page come from this site\u2019s own SSE stream. If there is data it is shown; if there is none it says so. Reloading cannot invent different numbers.',
  },
  scheduleEyebrow: { zh: '下一步', en: 'Next' },
  scheduleTitle: { zh: '投稿排期', en: 'Submission schedule' },
  scheduleDescription: {
    zh: '目标刊为拟投计划，不是已确定的投稿。',
    en: 'Target venues are planned, not confirmed submissions.',
  },
  milestonesDone: { zh: '{done} / {total} 个节点已完成', en: '{done} / {total} checkpoints done' },
  traceLabel: { zh: '实验脉冲走线', en: 'Experiment pulse trace' },
  experimentsDescription: {
    zh: '前期工作里可核实的节点，含阴性结果。',
    en: 'Verifiable checkpoints from prior work, including negative results.',
  },
  heatTitle: { zh: '内容热度', en: 'Content heat' },
  heatDescription: { zh: '近 30 天访问量最高的页面。', en: 'Most visited pages in the last 30 days.' },
  heatEmpty: {
    zh: '还没有埋点数据。数据库初始化并开始接收访问后，这里会显示页面热度。',
    en: 'No analytics data yet. Once the database is initialised and visits are recorded, page heat appears here.',
  },
  scope: { zh: '口径', en: 'Scope' },
  heatScope: {
    zh: '只统计同源 GET 页面访问；不落明文 IP，只存哈希。',
    en: 'Same-origin GET page views only; IPs are stored as hashes, never in plain text.',
  },
  totals: {
    zh: '已完成节点 {done} 个；全臂交付唯一单元 {cells}，已知请求 {requests}（下界）。',
    en: '{done} checkpoints done; {cells} unique delivered cells; {requests} known requests (lower bound).',
  },
  disconnected: { zh: '已断开', en: 'Disconnected' },
  statusTitle: { zh: '实时状态', en: 'Live status' },
  stale: { zh: '已连接 · 数据停更', en: 'Connected · stream stalled' },
  retryAction: { zh: '立即重试', en: 'Retry now' },
  reconnectHint: {
    zh: '连接会在 {seconds} 秒后自动重试；也可以点「立即重试」马上再连一次。',
    en: 'The stream retries automatically in {seconds} seconds, or press “Retry now”.',
  },
  waitingFrame: {
    zh: '正在等待第一帧数据；在收到真实数据之前，这里不显示任何数字。',
    en: 'Waiting for the first frame. No number is shown until real data arrives.',
  },
  noRealtime: {
    zh: '暂无实时数据：数据流超过预期间隔没有推送，旧数字已撤下，不再当作实时值。',
    en: 'No live data: the stream has not pushed within the expected window, so stale numbers are withdrawn instead of shown as live.',
  },
  lastKnown: { zh: '断开前最后一帧的在线数：', en: 'Last online count before the disconnect:' },
  lastPush: { zh: '最后推送', en: 'Last push' },
  activeSessions: { zh: '最近活跃会话', en: 'Active sessions' },
  todayPageviews: { zh: '最近 24 小时页面浏览', en: 'Page views · last 24h' },
  eventsHint: {
    zh: '数据流每次只下发一小段最近活跃的会话，按最后活跃时间排序；不是历史事件总量。',
    en: 'The stream pushes only a short slice of recently active sessions, ordered by last activity — not a lifetime event total.',
  },
  pagesAria: { zh: '当前各页面在线人数', en: 'Online readers per page' },
  liveSource: {
    zh: '数据来自 /api/presence 的 SSE 数据流，连接状态直接显示在标题旁。',
    en: 'Data comes from the /api/presence SSE stream; the connection state is shown next to the title.',
  },
  asideTitle: { zh: '边注', en: 'Marginalia' },
  asideIndependenceTerm: { zh: '独立性', en: 'Independence' },
  asideIndependence: { zh: '本卷自成一份，不依赖其他卷。', en: 'This volume stands on its own; no other volume is required.' },
  asideNoteTerm: { zh: '要点', en: 'Key point' },
  asideNote: {
    zh: '数据库未初始化时显示空态，不整页报错。',
    en: 'When the database is not initialised the page shows an empty state instead of failing.',
  },
  asideScopeTerm: { zh: '口径', en: 'Scope' },
  /** 事件没有 tone 时徽章的兜底文字（正常数据里不会出现，但不留中文在英文页）。 */
  toneFallback: { zh: '事件', en: 'Event' },
} satisfies Record<string, CopyEntry>;

/** 实验脉冲的时间线分组名与徽章文字：都随语言走，不留英文 token 或中文词。 */
const TONE_LABELS: Record<Locale, Record<PulseTone, string>> = {
  zh: { brand: '关键节点', accent: '方法', ok: '已完成', warn: '核查', danger: '阴性结果' },
  en: { brand: 'Key point', accent: 'Method', ok: 'Done', warn: 'Check', danger: 'Negative result' },
};

interface PulseEventCopy {
  id: string;
  /** 左栏的分组名：前期工作 / 近期 / 具体日期。 */
  at: CopyEntry;
  /** 标题模板：`{matrix}` 这类占位符由 formatClaim 的结果填入，文案里不写数字。 */
  title: CopyEntry;
  detail: CopyEntry;
  tone: PulseTone;
  pulse?: boolean;
}

/**
 * 实验脉冲：前期工作里可核实的节点，区别于申报时间线。
 * 文案在这里按语言各写一份；数字一律以 {占位符} 交给 formatClaim。
 */
const PULSE_EVENTS_COPY: readonly PulseEventCopy[] = [
  {
    id: 'matrix',
    at: { zh: '前期工作', en: 'Prior work' },
    title: { zh: '六模型主矩阵完成 {matrix}', en: 'Six-model main matrix complete: {matrix}' },
    detail: {
      zh: '含仅做报告生成的第七模型为 {seventh}。',
      en: 'Including the report-only seventh model: {seventh}.',
    },
    tone: 'brand',
    pulse: true,
  },
  {
    id: 'crossmodal',
    at: { zh: '前期工作', en: 'Prior work' },
    title: { zh: '跨模态本地臂 {crossmodal}', en: 'Cross-modal local arm: {crossmodal}' },
    detail: {
      zh: '三个模态的本地检查点在同一契约段下跑完，prompt 只换解剖名词与标签集。',
      en: 'Local checkpoints for all three modalities run under the same contract block; only the anatomy nouns and label sets change in the prompt.',
    },
    tone: 'accent',
  },
  {
    id: 'census',
    at: { zh: '前期工作', en: 'Prior work' },
    title: { zh: '分母普查：发现非均匀分母', en: 'Denominator census: non-uniform denominators found' },
    detail: {
      zh: '逐文件核对分母后标出非均匀条目，其中一个含重复键；这正是「分母不可比」的实证。',
      en: 'Every file\'s denominator was checked and the non-uniform entries were marked, one of them containing duplicate keys; this is the empirical evidence that denominators are not comparable.',
    },
    tone: 'warn',
    pulse: true,
  },
  {
    id: 'negative',
    at: { zh: '前期工作', en: 'Prior work' },
    title: {
      zh: '阴性结果：选择性信任框架未通过验证',
      en: 'Negative result: the selective-trust framework failed validation',
    },
    detail: {
      zh: '复合风险信号对 finding 级误差排序改变甚微，5% 风险预算下可用覆盖率最高仅个位数百分比。结论是框架未通过验证，按铁律必须报告。',
      en: 'The composite risk signal barely changes finding-level error ranking, and usable coverage at the 5% risk budget tops out in the single digits. The framework fails validation, and the rules require reporting it.',
    },
    tone: 'danger',
    pulse: true,
  },
  {
    id: 'verdict',
    at: { zh: '前期工作', en: 'Prior work' },
    title: {
      zh: 'MGD 预注册判据裁决：C1 FAIL / C2 PASS / C3 FAIL',
      en: 'MGD pre-declared criteria verdict: C1 FAIL / C2 PASS / C3 FAIL',
    },
    detail: {
      zh: '训练前写死的三条判据，实测后两条未达标，H0 不被拒绝。这是一次阴性结果，不是一次失败。',
      en: 'Three criteria were fixed before training; two are not met after measurement and H0 is not rejected. This is a negative result, not a failure.',
    },
    tone: 'danger',
    pulse: true,
  },
  {
    id: 'release',
    at: { zh: '2026-11-24', en: '2026-11-24' },
    title: { zh: 'cxr-selective-trust v9 归档 Zenodo', en: 'cxr-selective-trust v9 archived on Zenodo' },
    detail: {
      zh: 'SHA256SUMS 逐文件一致；发布包 {releaseMb}，不含影像与模型权重。',
      en: 'SHA256SUMS matches file by file; the release package is {releaseMb} and contains no imagery or model weights.',
    },
    tone: 'ok',
  },
  {
    id: 'gates',
    at: { zh: '近期', en: 'Recent' },
    title: { zh: 'MGD 质量门禁审计（{gates}）', en: 'MGD quality-gate audit ({gates})' },
    detail: {
      zh: '{checksContext}；单元测试 {testsPassed}、{testsSkipped}。',
      en: '{checksContext}; unit tests: {testsPassed}, {testsSkipped}.',
    },
    tone: 'ok',
  },
];

interface HeatEntry {
  path: string;
  views: number;
}

const HEAT_WINDOW_DAYS = 30;
const HEAT_LIMIT = 8;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 最近 24 小时的页面浏览数：给「今日事件」一个真实来源。
 * 直接读埋点表；数据库不可用时返回 null，界面显示「—」而不是 0。
 */
async function readRecentPageviews(): Promise<number | null> {
  try {
    const { getOverview } = await import('@/lib/server/repositories/analytics');
    const to = Date.now();

    return getOverview({ from: to - DAY_MS, to }).totals.pageviews;
  } catch {
    return null;
  }
}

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

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const title = t['pulse.title'];
  const description = t['pulse.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/pulse' },
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      url: '/pulse',
      title,
      description,
      images: [ogImagePath({ title, subtitle: description, kicker: 'Pulse', locale })],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function PulsePage(): Promise<ReactElement> {
  const [locale, t, timeline, heat, recentPageviews] = await Promise.all([
    getLocale(),
    getServerDictionary(),
    getTimeline(),
    readHeat(),
    readRecentPageviews(),
  ]);

  const text = (entry: CopyEntry): string => entry[locale];
  const fill = (entry: CopyEntry, values: Record<string, string | number>): string =>
    Object.entries(values).reduce(
      (value, [key, replacement]) => value.replace(`{${key}}`, String(replacement)),
      text(entry),
    );

  /** 模板串填值：只替换 `{key}`，不碰文案本身；数字全部来自 formatClaim 的返回值。 */
  const fillText = (template: string, values: Record<string, string>): string =>
    Object.entries(values).reduce(
      (value, [key, replacement]) => value.replaceAll(`{${key}}`, replacement),
      template,
    );

  const claimText = {
    matrix: formatClaim('calls.six_model_matrix', locale),
    seventh: formatClaim('calls.six_plus_seventh', locale),
    crossmodal: formatClaim('calls.crossmodal_local', locale),
    releaseMb: formatClaim('artifact.cxr_zenodo_mb', locale),
    gates: formatClaim('artifact.mgd_quality_gates', locale),
    checksContext: claimContext('artifact.mgd_quality_checks', locale),
    testsPassed: formatClaim('artifact.mgd_tests_passed', locale),
    testsSkipped: formatClaim('artifact.mgd_tests_skipped', locale),
  };

  // 实验脉冲：把前期工作里可核实的节点单独拎出来，区别于申报时间线。
  const pulseEvents: PulseEvent[] = PULSE_EVENTS_COPY.map((event) => ({
    id: event.id,
    at: text(event.at),
    title: fillText(text(event.title), claimText),
    detail: fillText(text(event.detail), claimText),
    tone: event.tone,
    ...(event.pulse === undefined ? {} : { pulse: event.pulse }),
  }));

  const doneCount = timeline.filter((item) => item.status === 'done').length;
  const progressPercent = timeline.length === 0 ? 0 : Math.round((doneCount / timeline.length) * 100);

  const nextSteps = timeline.filter((item) => item.status === 'planned').slice(0, 4);

  const folio = getFolioByHref('/pulse');
  const toc = [
    { id: 'events', label: text(COPY.liveTitle) },
    { id: 'schedule', label: text(COPY.scheduleTitle) },
  ];

  const aside = (
    <Marginalia title={text(COPY.asideTitle)}>
      <MarginalNote term={text(COPY.asideIndependenceTerm)}>{text(COPY.asideIndependence)}</MarginalNote>
      <MarginalNote term={text(COPY.asideNoteTerm)}>{text(COPY.asideNote)}</MarginalNote>
      <MarginalNote term={text(COPY.asideScopeTerm)}>
        {locale === 'zh' ? (
          <>
            关键数字经 <code className="label-num">lib/claims</code> 输出，带口径与禁止用法。
          </>
        ) : (
          <>
            Key numbers are emitted through <code className="label-num">lib/claims</code> with their basis.
          </>
        )}
      </MarginalNote>
    </Marginalia>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
      <div className="flex flex-col gap-2 pt-8">
        <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['pulse.title'] }]} />
        {folio === undefined ? null : <DossierCover folio={folio} />}
      </div>

      {/*
        标题去重：封面已经是 h1「活动脉搏」，本节改用「实时数据」，同一屏不再出现两个同名大标题。
        id 用 "events"，与 DossierCover 里 folio.quick.href（#events）对齐。
      */}
      <Section
        index="01"
        id="events"
        eyebrow={t['nav.pulse']}
        title={text(COPY.liveTitle)}
        description={text(COPY.liveDescription)}
      >
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-6 lg:col-span-5">
            <PresenceStream
              todayPageviews={recentPageviews}
              labels={{
                statusTitle: text(COPY.statusTitle),
                online: t['pulse.online'],
                events: t['pulse.events'],
                connecting: t['pulse.stream.connecting'],
                connected: t['pulse.stream.connected'],
                disconnected: text(COPY.disconnected),
                stale: text(COPY.stale),
                empty: t['pulse.empty'],
                source: t['pulse.source'],
                liveSource: text(COPY.liveSource),
                retryAction: text(COPY.retryAction),
                reconnectHint: text(COPY.reconnectHint),
                waitingFrame: text(COPY.waitingFrame),
                noRealtime: text(COPY.noRealtime),
                lastKnown: text(COPY.lastKnown),
                lastPush: text(COPY.lastPush),
                activeSessions: text(COPY.activeSessions),
                todayPageviews: text(COPY.todayPageviews),
                eventsHint: text(COPY.eventsHint),
                pagesAria: text(COPY.pagesAria),
              }}
            />

            <Card>
              <CardHeader>
                <CardTitle>{t['pulse.milestones']}</CardTitle>
                <CardDescription className="label-num">
                  {fill(COPY.milestonesDone, { done: doneCount, total: timeline.length })}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-center gap-6">
                <ProgressRing value={progressPercent} label={t['pulse.milestones']} tone="brand" size={96} />
                <ul className="flex min-w-0 flex-col gap-2">
                  {nextSteps.map((item) => (
                    /* 日期整串不折行（V-9）；窄屏放不下时日期单独一行、标题在下方，
                       避免日期 min-content 把整张卡片在 320 下撑出视口。 */
                    <li key={item.id} className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-2">
                      <time dateTime={item.date} className="label-num shrink-0 whitespace-nowrap text-fg-subtle">
                        {item.date}
                      </time>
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
              label={text(COPY.traceLabel)}
            />

            <Card>
              <CardHeader>
                <CardTitle>{t['pulse.experiments']}</CardTitle>
                <CardDescription>{text(COPY.experimentsDescription)}</CardDescription>
              </CardHeader>
              <CardContent>
                <PulseTimeline
                  events={pulseEvents}
                  ariaLabel={t['pulse.experiments']}
                  expandLabel={t['common.expand']}
                  collapseLabel={t['common.collapse']}
                  eventLabel={text(COPY.toneFallback)}
                  toneLabels={TONE_LABELS[locale]}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{text(COPY.heatTitle)}</CardTitle>
                <CardDescription>{text(COPY.heatDescription)}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {heat.length === 0 ? (
                  <p className="text-sm text-fg-muted">{text(COPY.heatEmpty)}</p>
                ) : (
                  <BarCompare
                    data={heat.map((entry) => ({ label: entry.path, value: entry.views, tone: 'brand' as const }))}
                    ariaLabel={text(COPY.heatDescription)}
                  />
                )}
                <p className="flex items-center gap-2 text-xs text-fg-subtle">
                  <Badge variant="outline">{text(COPY.scope)}</Badge>
                  {text(COPY.heatScope)}
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </Section>

      <Section
        index="02"
        id="schedule"
        eyebrow={text(COPY.scheduleEyebrow)}
        title={text(COPY.scheduleTitle)}
        description={text(COPY.scheduleDescription)}
      >
        <div className="grid gap-6 lg:grid-cols-4">
          {nextSteps.map((item) => (
            <Card key={item.id}>
              <CardHeader>
                <time dateTime={item.date} className="label-num whitespace-nowrap text-fg-subtle">
                  {item.date}
                </time>
                <CardTitle className="text-base">{item.title[locale]}</CardTitle>
                <CardDescription>{item.description[locale]}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
        <p className="mt-6 text-sm text-fg-muted">
          {fill(COPY.totals, {
            done: doneCount,
            cells: formatClaim('calls.delivered_cells', locale),
            requests: formatClaim('calls.known_requests_lower_bound', locale),
          })}
        </p>
      </Section>
    </FolioLayout>
  );
}
