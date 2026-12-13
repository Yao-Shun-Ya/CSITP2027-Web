import type { Metadata } from 'next';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import type { TimelineItem } from '@/components/sections/TimelineTrack';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

import { getMilestones, getTimeline } from '@/lib/content';
import { expandClaimPlaceholders } from '@/lib/claims';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { DossierCover, FilmStrip, FolioLayout, Marginalia, MarginalNote } from '@/components/dossier';
import { getFolioByHref } from '@/lib/folio';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerDictionary();
  const title = t['milestones.title'];
  const description = t['milestones.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/milestones' },
    openGraph: {
      title,
      description,
      url: '/milestones',
      images: [`/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}&kicker=Milestones`],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

/** 中期检查的验收口径：写清楚「看什么」，否则「准备」无从谈起。 */
const MIDTERM_CHECKLIST: readonly { item: string; note: string }[] = [
  { item: '论文初稿', note: '三篇手稿的完整初稿，含方法、结果与局限章节' },
  { item: '软著受理', note: '两项软件著作权的受理证明' },
  { item: '工具可演示', note: 'CPU-only 审计工具包可在无 GPU 环境下现场跑通' },
  { item: '判据预声明', note: '训练前写死的判据与实测裁决记录，含阴性结果' },
  { item: '产物清单', note: '冻结预测文件、校验和清单与复算脚本' },
];

const CLOSURE_CRITERIA: readonly { item: string; note: string }[] = [
  { item: '国家级 / 省级', note: '论文 2 篇或重要论文 1 篇，第一作者为负责人并标注基金与项目编号' },
  { item: '校级', note: '论文 1 篇' },
  { item: '软著', note: '属于成果但不在结题条件列举项内，不能单独结题' },
];

export default async function MilestonesPage(): Promise<React.ReactElement> {
  const [locale, t, timeline, milestones] = await Promise.all([
    getLocale(),
    getServerDictionary(),
    getTimeline(),
    getMilestones(),
  ]);

  const trackItems: TimelineItem[] = timeline.map((item) => ({
    id: item.id,
    date: item.date,
    title: item.title[locale],
    description: item.description[locale],
    status: item.status,
    category: item.category,
    highlight: item.highlight,
  }));

  const doneCount = timeline.filter((item) => item.status === 'done').length;

  const folio = getFolioByHref('/milestones');
  const toc = [
    { id: 's1', label: t['milestones.title'] },
    { id: 's2', label: '中期检查看什么' },
    { id: 's3', label: '结题验收标准' },
    { id: 's4', label: '里程碑说明' },
  ];

  const aside = (
    <Marginalia title="边注">
      <MarginalNote term="独立性">本卷自成一份，不依赖其他卷。</MarginalNote>
      <MarginalNote term="要点">中期检查落在执行期第 4 个月，通过后才择优推荐。</MarginalNote>
      <MarginalNote term="口径">页面上的数字全部经 <code className="label-num">lib/claims</code> 输出，并带出处。</MarginalNote>
    </Marginalia>
  );

  return (
      <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
        <div className="flex flex-col gap-2 pt-8">
          <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['milestones.title'] }]} />
          {folio === undefined ? null : <DossierCover folio={folio} />}
        </div>

        <Section index="01" id="s1"
          eyebrow={t['nav.milestones']}
          title={t['milestones.title']}
          description={t['milestones.subtitle']}
        >
          <p className="mb-8 text-sm text-fg-muted">
            {doneCount} / {timeline.length} 个节点已完成
          </p>
          <FilmStrip
            items={trackItems}
            labels={{
              done: t['milestones.status.done'],
              active: t['milestones.status.active'],
              planned: t['milestones.status.planned'],
              prev: t['common.prev'],
              next: t['common.next'],
            }}
          />
        </Section>

        <Section index="02" id="s2" eyebrow="验收" title="中期检查看什么" description="执行期第 4 个月的关键节点，通过后才择优推荐省级与国家级。">
          <Card>
            <CardContent className="pt-5">
              <ul className="flex flex-col gap-4">
                {MIDTERM_CHECKLIST.map((entry) => (
                  <li key={entry.item} className="flex flex-col gap-1 border-b border-line pb-4 last:border-b-0 last:pb-0">
                    <span className="text-sm font-medium text-fg">{entry.item}</span>
                    <span className="text-sm leading-relaxed text-fg-muted">{entry.note}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </Section>

        <Section index="03" id="s3" eyebrow="结题" title="结题验收标准" description="软著不在结题条件列举项内，论文才是硬路径。">
          <div className="grid gap-6 lg:grid-cols-3">
            {CLOSURE_CRITERIA.map((entry) => (
              <Card key={entry.item}>
                <CardHeader>
                  <CardTitle className="text-base">{entry.item}</CardTitle>
                  <CardDescription>{entry.note}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </Section>

        <Section index="04" id="s4" eyebrow="详情" title="里程碑说明" description="每个里程碑的目标日期与具体内容。">
          <div className="grid gap-6 lg:grid-cols-2">
            {milestones.map((doc) => (
              <Card key={doc.slug}>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{doc.frontmatter.category}</Badge>
                    {doc.frontmatter.targetDate === undefined ? null : (
                      <Badge variant="mono">目标 {doc.frontmatter.targetDate}</Badge>
                    )}
                  </div>
                  <CardTitle>{doc.frontmatter.title}</CardTitle>
                  <CardDescription>{doc.frontmatter.summary}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="prose-site text-sm">
                    <ReactMarkdown rehypePlugins={[rehypeSanitize]}>
                      {expandClaimPlaceholders(doc.body, locale)}
                    </ReactMarkdown>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </Section>
    </FolioLayout>
  );
}
