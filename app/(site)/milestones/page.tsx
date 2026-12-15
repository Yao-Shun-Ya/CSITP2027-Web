import type { Metadata } from 'next';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import { MarkdownTable } from '@/components/markdown/MarkdownTable';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { Badge } from '@/components/ui/badge';
import { getMilestones, getTimeline, type TimelineItem } from '@/lib/content';
import { expandClaimPlaceholders } from '@/lib/claims';
import { OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import type { Dictionary } from '@/lib/i18n/dictionary';
import { DossierCover } from '@/components/dossier/DossierCover';
import { FolioLayout } from '@/components/dossier/FolioLayout';
import { Marginalia, MarginalNote } from '@/components/dossier/Marginalia';
import { getFolioByHref } from '@/lib/folio';
import type { Locale } from '@/lib/i18n/config';
import { MilestoneTrack, type MilestoneNode } from './_components/MilestoneTrack';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const title = t['milestones.title'];
  const description = t['milestones.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/milestones' },
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      url: '/milestones',
      title,
      description,
      images: [ogImagePath({ title, subtitle: description, kicker: 'Milestones', locale })],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

const STATUS_LABEL_KEY: Record<
  TimelineItem['status'],
  'milestones.status.done' | 'milestones.status.active' | 'milestones.status.planned'
> = {
  done: 'milestones.status.done',
  active: 'milestones.status.active',
  planned: 'milestones.status.planned',
};

const CATEGORY_LABEL_KEY: Record<
  TimelineItem['category'],
  | 'milestones.category.application'
  | 'milestones.category.research'
  | 'milestones.category.submission'
  | 'milestones.category.milestone'
  | 'milestones.category.publication'
> = {
  application: 'milestones.category.application',
  research: 'milestones.category.research',
  submission: 'milestones.category.submission',
  milestone: 'milestones.category.milestone',
  publication: 'milestones.category.publication',
};

/**
 * 节点说明（MDX）的 category 是自由文本，目前只有三个取值，且都落在 messages 已有的分类词上。
 * 用同一批字典键输出，英文页不再出现中文分类徽章；将来出现新取值就原样显示，不猜。
 */
const DOC_CATEGORY_LABEL_KEY: Readonly<
  Record<string, (typeof CATEGORY_LABEL_KEY)[TimelineItem['category']]>
> = {
  申报: 'milestones.category.application',
  里程碑: 'milestones.category.milestone',
  投稿: 'milestones.category.publication',
};

function docCategoryLabel(category: string, t: Dictionary): string {
  const key = DOC_CATEGORY_LABEL_KEY[category];

  return key === undefined ? category : t[key];
}

interface MilestonesCopy {
  toc: { timeline: string; midterm: string; closure: string; docs: string };
  statusEyebrow: string;
  statusActive: string;
  statusNext: string;
  statusAllDone: string;
  statusCounts: string;
  timelineTitle: string;
  timelineDesc: string;
  track: string;
  statusPrefix: string;
  midtermTitle: string;
  midtermDesc: string;
  midterm: readonly { item: string; note: string }[];
  closureTitle: string;
  closureDesc: string;
  closure: readonly { item: string; note: string }[];
  docsTitle: string;
  docsDesc: string;
  docsDateLabel: string;
  docsChineseOnly: string;
  aside: { independence: string; midterm: string; scope: string };
}

const COPY: Record<Locale, MilestonesCopy> = {
  zh: {
    toc: { timeline: '时间线', midterm: '中期检查', closure: '结题验收', docs: '节点说明' },
    statusEyebrow: '现在走到哪一步',
    statusActive: '进行中：{title}（{date}）',
    statusNext: '下一个节点：{title}（{date}）',
    statusAllDone: '时间线上的节点已全部完成。',
    statusCounts: '已过 {done} · 进行中 {active} · 计划中 {planned}',
    timelineTitle: '从申报到结题',
    timelineDesc: '按日期排列的全部节点；关键节点单独标出，状态用文字说清楚。',
    track: '时间线，按日期从前到后排列。',
    statusPrefix: '状态',
    midtermTitle: '中期检查看什么',
    midtermDesc: '执行期第 4 个月的关键节点，通过后才择优推荐省级与国家级。',
    midterm: [
      { item: '论文初稿', note: '三篇手稿的完整初稿，含方法、结果与局限章节' },
      { item: '软著受理', note: '两项软件著作权的受理证明' },
      { item: '工具可演示', note: 'CPU-only 审计工具包可在无 GPU 环境下现场跑通' },
      { item: '判据预声明', note: '训练前写死的判据与实测裁决记录，含阴性结果' },
      { item: '产物清单', note: '冻结预测文件、校验和清单与复算脚本' },
    ],
    closureTitle: '结题验收标准',
    closureDesc: '软著不在结题条件列举项内，论文才是硬路径。',
    closure: [
      { item: '国家级 / 省级', note: '论文 2 篇或重要论文 1 篇，第一作者为负责人并标注基金与项目编号' },
      { item: '校级', note: '论文 1 篇' },
      { item: '软著', note: '属于成果但不在结题条件列举项内，不能单独结题' },
    ],
    docsTitle: '节点说明',
    docsDesc: '每个节点的目标日期、准备材料与验收口径。',
    docsDateLabel: '记录日期',
    docsChineseOnly: '',
    aside: {
      independence: '本卷自成一份，不依赖其他卷。',
      midterm: '中期检查落在执行期第 4 个月，通过后才择优推荐。',
      scope: '关键数字经 lib/claims 输出，带口径与禁止用法。',
    },
  },
  en: {
    toc: { timeline: 'Timeline', midterm: 'Midterm review', closure: 'Closure', docs: 'Node details' },
    statusEyebrow: 'Where we are now',
    statusActive: 'In progress: {title} ({date})',
    statusNext: 'Next checkpoint: {title} ({date})',
    statusAllDone: 'All checkpoints on the timeline are complete.',
    statusCounts: '{done} done · {active} in progress · {planned} planned',
    timelineTitle: 'From application to closure',
    timelineDesc: 'Every checkpoint in date order; key checkpoints are marked and every status is spelled out in words.',
    track: 'Timeline, ordered by date from earliest to latest.',
    statusPrefix: 'Status',
    midtermTitle: 'What the midterm review looks at',
    midtermDesc:
      'The checkpoint in month 4 of the execution period; only after passing it can the project be recommended for provincial and national tiers.',
    midterm: [
      { item: 'Paper drafts', note: 'Complete drafts of the three manuscripts, including methods, results and limitations' },
      { item: 'Software-copyright acceptance', note: 'Acceptance receipts for two software-copyright applications' },
      { item: 'A demonstrable toolkit', note: 'The CPU-only audit toolkit runs on site without a GPU' },
      { item: 'Pre-declared criteria', note: 'Criteria fixed before training, with measured verdicts including the negative result' },
      { item: 'Artifact inventory', note: 'Frozen prediction files, checksum manifests and recomputation scripts' },
    ],
    closureTitle: 'Closure and acceptance criteria',
    closureDesc: 'Software copyrights are not among the listed completion conditions, so papers are the hard path.',
    closure: [
      {
        item: 'National / provincial',
        note: 'Two papers or one important paper; the first author must be the PI and the funding and project number must be acknowledged',
      },
      { item: 'University-level', note: 'One paper' },
      {
        item: 'Software copyright',
        note: 'Counts as an output but is not among the listed completion conditions and cannot close the project on its own',
      },
    ],
    docsTitle: 'Node details',
    docsDesc: 'Target dates, preparation material and acceptance wording for each node.',
    docsDateLabel: 'Recorded',
    docsChineseOnly: 'The milestone documents below are currently written in Chinese; the timeline above is fully bilingual.',
    aside: {
      independence: 'This volume stands on its own; no other volume is required.',
      midterm: 'The midterm review falls in month 4 of the execution period; recommendation follows only after passing it.',
      scope: 'Key numbers are emitted through lib/claims with their basis.',
    },
  },
};

function fill(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce((text, [key, value]) => text.replace(`{${key}}`, String(value)), template);
}

export default async function MilestonesPage(): Promise<React.ReactElement> {
  const [locale, t, timeline, milestones] = await Promise.all([
    getLocale(),
    getServerDictionary(),
    getTimeline(),
    getMilestones(),
  ]);

  const copy = COPY[locale];

  /**
   * 节点说明按 frontmatter.lang 取当前语言的文档；数据层还没有英文版时回退中文，
   * 并在英文页显式说明「这些文档目前只有中文」——不静默留中文，也不删信息。
   * 数据层补上 content/milestones/*.en.mdx（lang: en）之后，这里自动切过去。
   */
  const docsInLocale = milestones.filter((doc) => doc.frontmatter.lang === locale);
  const docs = docsInLocale.length > 0 ? docsInLocale : milestones;
  const docsFallback = locale === 'en' && docsInLocale.length === 0;

  const nodes: MilestoneNode[] = timeline.map((item) => ({
    id: item.id,
    date: item.date,
    title: item.title[locale],
    description: item.description[locale],
    status: item.status,
    categoryLabel: t[CATEGORY_LABEL_KEY[item.category]],
    statusLabel: t[STATUS_LABEL_KEY[item.status]],
    highlight: item.highlight,
  }));

  const doneCount = timeline.filter((item) => item.status === 'done').length;
  const activeCount = timeline.filter((item) => item.status === 'active').length;
  const plannedCount = timeline.filter((item) => item.status === 'planned').length;

  const activeItem = timeline.find((item) => item.status === 'active');
  const nextItem = timeline.find((item) => item.status === 'planned');

  const statusSentence =
    activeItem !== undefined
      ? fill(copy.statusActive, { title: activeItem.title[locale], date: activeItem.date })
      : nextItem !== undefined
        ? fill(copy.statusNext, { title: nextItem.title[locale], date: nextItem.date })
        : copy.statusAllDone;

  const statusCounts = fill(copy.statusCounts, {
    done: doneCount,
    active: activeCount,
    planned: plannedCount,
  });

  const folio = getFolioByHref('/milestones');
  const toc = [
    { id: 'timeline', label: copy.toc.timeline },
    { id: 'midterm', label: copy.toc.midterm },
    { id: 'closure', label: copy.toc.closure },
    { id: 'docs', label: copy.toc.docs },
  ];

  const aside = (
    <Marginalia title={locale === 'zh' ? '边注' : 'Margin'}>
      <MarginalNote term={locale === 'zh' ? '独立性' : 'Independence'}>{copy.aside.independence}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '要点' : 'Key point'}>{copy.aside.midterm}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '口径' : 'Scope'}>{copy.aside.scope}</MarginalNote>
    </Marginalia>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
      <div className="flex flex-col gap-2 pt-8">
        <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['milestones.title'] }]} />
        {folio === undefined ? null : <DossierCover folio={folio} />}
      </div>

      {/* 顶部一句话状态：读者不必读完 14 个节点就能知道现在走到哪一步。 */}
      <div className="surface-paper mt-8 flex flex-col gap-2 p-5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
        <div className="flex flex-col gap-1">
          <p className="eyebrow text-fg-subtle">{copy.statusEyebrow}</p>
          <p className="text-sm leading-relaxed text-fg">{statusSentence}</p>
        </div>
        <p className="label-num shrink-0 text-fg-muted">{statusCounts}</p>
      </div>

      <Section
        id="timeline"
        index="01"
        eyebrow={t['nav.milestones']}
        title={copy.timelineTitle}
        description={copy.timelineDesc}
      >
        <MilestoneTrack
          items={nodes}
          labels={{ track: copy.track, highlight: t['milestones.highlight'], statusPrefix: copy.statusPrefix }}
        />
      </Section>

      <Section
        index="02"
        id="midterm"
        eyebrow={t['milestones.category.milestone']}
        title={copy.midtermTitle}
        description={copy.midtermDesc}
      >
        <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
          {copy.midterm.map((entry) => (
            <div key={entry.item} className="flex flex-col gap-1 border-t border-line pt-3">
              <dt className="text-sm font-medium text-fg">{entry.item}</dt>
              <dd className="text-sm leading-relaxed text-fg-muted">{entry.note}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section
        index="03"
        id="closure"
        eyebrow={t['milestones.category.submission']}
        title={copy.closureTitle}
        description={copy.closureDesc}
      >
        <dl className="flex flex-col gap-5">
          {copy.closure.map((entry) => (
            <div key={entry.item} className="grid gap-1 border-t border-line pt-3 sm:grid-cols-[12rem_1fr] sm:gap-6">
              <dt className="text-sm font-medium text-fg">{entry.item}</dt>
              <dd className="text-sm leading-relaxed text-fg-muted">{entry.note}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section index="04" id="docs" eyebrow={locale === 'zh' ? '详情' : 'Details'} title={copy.docsTitle} description={copy.docsDesc}>
        {docsFallback ? (
          <p className="mb-8 max-w-3xl text-sm leading-relaxed text-fg-muted">{copy.docsChineseOnly}</p>
        ) : null}

        <div className="flex flex-col gap-12">
          {docs.map((doc) => (
            /* 节点说明的 lang 逐篇取自 frontmatter：英文文档按 en 渲染，回退的中文文档标 zh-CN，
               读屏不会把中文当英文词念。 */
            <article
              key={doc.slug}
              lang={doc.frontmatter.lang === 'en' ? 'en' : 'zh-CN'}
              className="flex flex-col gap-4 border-t border-line pt-6"
            >
              <header className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Badge variant="brand">{docCategoryLabel(doc.frontmatter.category, t)}</Badge>
                  <span className="flex items-center gap-2">
                    <span className="eyebrow text-fg-subtle">{copy.docsDateLabel}</span>
                    <time dateTime={doc.frontmatter.date} className="label-num text-fg-muted">
                      {doc.frontmatter.date}
                    </time>
                  </span>
                  {doc.frontmatter.targetDate === undefined ? null : (
                    <span className="flex items-center gap-2">
                      <span className="eyebrow text-fg-subtle">{t['milestones.targetDate']}</span>
                      <time dateTime={doc.frontmatter.targetDate} className="label-num text-fg-muted">
                        {doc.frontmatter.targetDate}
                      </time>
                    </span>
                  )}
                </div>
                <h3 className="font-serif text-xl leading-snug font-bold text-fg">{doc.frontmatter.title}</h3>
                <p className="max-w-3xl text-sm leading-relaxed text-fg-muted">{doc.frontmatter.summary}</p>
              </header>
              {/* 正文 14px 时 prose-site 的行内 code 是 0.9em = 12.6px，脱离八级字号（建议 3）；
                  只在本页把段落内的行内 code 定为 text-xs（12px），不动全局 prose-site。 */}
              <div className="prose-site max-w-3xl text-sm [&_p_code]:text-xs">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeSanitize]}
                  components={{
                    // 文章标题已经是 h3；Markdown 里的 ## 降一级，标题层级不回头。
                    h2: ({ children }: { children?: React.ReactNode }) => <h4>{children}</h4>,
                    h3: ({ children }: { children?: React.ReactNode }) => <h5>{children}</h5>,
                    table: (props) => (
                      <MarkdownTable
                        {...props}
                        label={locale === 'zh' ? '表格，可横向滚动' : 'Table, scroll horizontally'}
                        hint={locale === 'zh' ? '← 左右滑动查看完整表格 →' : '← Scroll sideways for the full table →'}
                      />
                    ),
                  }}
                >
                  {expandClaimPlaceholders(doc.body, locale)}
                </ReactMarkdown>
              </div>
            </article>
          ))}
        </div>
      </Section>
    </FolioLayout>
  );
}
