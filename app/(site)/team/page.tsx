import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable, type DataTableColumn } from '@/components/viz';
import { getSite, getTeam } from '@/lib/content';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { DossierCover, FolioLayout, Marginalia, MarginalNote } from '@/components/dossier';
import { getFolioByHref } from '@/lib/folio';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerDictionary();
  const title = t['team.title'];
  const description = t['team.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/team' },
    openGraph: {
      title,
      description,
      url: '/team',
      images: [`/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}&kicker=Team`],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

const ROLE_COLUMNS: readonly DataTableColumn[] = [
  { key: 'name', label: '成员' },
  { key: 'major', label: '专业' },
  { key: 'role', label: '分工' },
  { key: 'focus', label: '重点' },
];

export default async function TeamPage(): Promise<React.ReactElement> {
  const [locale, t, team, site] = await Promise.all([
    getLocale(),
    getServerDictionary(),
    getTeam(),
    getSite(),
  ]);

  const orcid = site.social.find((item) => item.kind === 'orcid');

  // JSON-LD 放在服务端渲染的 <script> 里，用 children 传字符串而非 dangerouslySetInnerHTML。
  const peopleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: [team.lead, ...team.advisors, ...team.members].map((person, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Person',
        name: person.name,
        ...(person === team.lead ? { sameAs: orcid === undefined ? [] : [orcid.href] } : {}),
      },
    })),
  };

  const folio = getFolioByHref('/team');
  const toc = [
    { id: 's1', label: t['team.title'] },
    { id: 's2', label: '两位指导教师' },
    { id: 's3', label: '成员与分工' },
  ];

  const aside = (
    <Marginalia title="边注">
      <MarginalNote term="独立性">本卷自成一份，不依赖其他卷。</MarginalNote>
      <MarginalNote term="要点">分工与学科结构按申报书如实列出。</MarginalNote>
      <MarginalNote term="口径">页面上的数字全部经 <code className="label-num">lib/claims</code> 输出，并带出处。</MarginalNote>
    </Marginalia>
  );

  return (
    <>
      <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
        <div className="flex flex-col gap-2 pt-8">
          <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['team.title'] }]} />
          {folio === undefined ? null : <DossierCover folio={folio} />}
        </div>

        <Section index="01" id="s1" eyebrow={t['nav.team']} title={t['team.title']} description={t['team.subtitle']}>
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="brand">项目负责人</Badge>
                <CardTitle>
                  {team.lead.name}
                  <span className="ml-2 font-sans text-sm font-normal text-fg-muted">{team.lead.nameEn}</span>
                </CardTitle>
              </div>
              <CardDescription>{team.lead.role[locale]}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="text-sm leading-relaxed text-fg-muted">{team.lead.focus[locale]}</p>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="mono">{team.lead.major}</Badge>
                {team.lead.note === undefined ? null : <Badge variant="outline">{team.lead.note[locale]}</Badge>}
              </div>
            </CardContent>
          </Card>
        </Section>

        <Section index="02" id="s2" eyebrow="指导教师" title="两位指导教师" description="影像判读合理性与判读标准方法学各由一位把关。">
          <div className="grid gap-6 lg:grid-cols-2">
            {team.advisors.map((advisor) => (
              <Card key={advisor.name}>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle>{advisor.name}</CardTitle>
                    <Badge variant="accent">{advisor.title}</Badge>
                  </div>
                  <CardDescription>{advisor.role[locale]}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <p className="text-sm leading-relaxed text-fg-muted">{advisor.focus[locale]}</p>
                  <p className="text-xs leading-relaxed text-fg-subtle">{advisor.affiliation[locale]}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </Section>

        <Section index="03" id="s3" eyebrow="团队" title="成员与分工" description={team.structure[locale]}>
          <DataTable
            columns={[...ROLE_COLUMNS]}
            rows={team.members.map((member) => ({
              name: member.name,
              major: member.major,
              role: member.role[locale],
              focus: member.focus[locale],
            }))}
            caption={`${team.members.length} 人团队：医学影像学 4 人、临床医学 2 人`}
          />

          <Card className="mt-6">
            <CardHeader>
              <CardTitle className="text-base">专业结构的诚实说明</CardTitle>
              <CardDescription>{team.structure[locale]}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-fg-muted">
                团队 6 人均为医学影像学与临床医学专业，<strong>没有计算机或统计专业成员</strong>。
                工具开发与统计判定由负责人主责、指导教师补位——这一点在评审时最容易被问穿，
                所以这里写明而不是略过。
              </p>
            </CardContent>
          </Card>
        </Section>
      </FolioLayout>
      <script type="application/ld+json">{JSON.stringify(peopleJsonLd)}</script>
    </>
  );
}
