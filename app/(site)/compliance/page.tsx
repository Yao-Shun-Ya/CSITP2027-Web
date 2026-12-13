import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { Reveal } from '@/components/motion/Reveal';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable, type DataTableColumn } from '@/components/viz';
import { getCompliance } from '@/lib/content';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { DossierCover, FolioLayout, Marginalia, MarginalNote, Stamp } from '@/components/dossier';
import { getFolioByHref } from '@/lib/folio';

export const dynamic = 'force-static';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerDictionary();
  const title = t['compliance.title'];
  const description = t['compliance.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/compliance' },
    openGraph: {
      title,
      description,
      url: '/compliance',
      images: [`/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}&kicker=Compliance`],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

type Category = 'status' | 'negative' | 'scope' | 'license' | 'ethics';

const CATEGORY_ORDER: readonly Category[] = ['status', 'negative', 'scope', 'ethics', 'license'];

const CATEGORY_LABEL: Record<Category, string> = {
  status: '成果状态',
  negative: '阴性结果',
  scope: '验证范围',
  ethics: '伦理',
  license: '许可',
};

const CATEGORY_BADGE: Record<Category, 'brand' | 'warn' | 'accent' | 'outline'> = {
  status: 'brand',
  negative: 'warn',
  scope: 'accent',
  ethics: 'outline',
  license: 'outline',
};

const FORBIDDEN_COLUMNS: readonly DataTableColumn[] = [
  { key: 'forbidden', label: '禁止说法' },
  { key: 'reason', label: '原因' },
  { key: 'replacement', label: '可替代说法' },
];

export default async function CompliancePage(): Promise<React.ReactElement> {
  const [locale, t, compliance] = await Promise.all([getLocale(), getServerDictionary(), getCompliance()]);

  const grouped = CATEGORY_ORDER.map((category) => ({
    category,
    items: compliance.statements.filter((statement) => statement.category === category),
  })).filter((group) => group.items.length > 0);

  const folio = getFolioByHref('/compliance');
  const toc = [
    { id: 's1', label: t['compliance.title'] },
    { id: 's2', label: '不可写清单' },
  ];

  const aside = (
    <Marginalia title="边注">
      <MarginalNote term="独立性">本卷自成一份，不依赖其他卷。</MarginalNote>
      <MarginalNote term="要点">每条声明都给出依据与可替代说法。</MarginalNote>
      <MarginalNote term="口径">页面上的数字全部经 <code className="label-num">lib/claims</code> 输出，并带出处。</MarginalNote>
    </Marginalia>
  );

  return (
      <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
        <div className="flex flex-col gap-2 pt-8">
          <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['compliance.title'] }]} />
          {folio === undefined ? null : <DossierCover folio={folio} />}
        </div>

        <Section index="01" id="s1"
          eyebrow={t['nav.compliance']}
          title={t['compliance.title']}
          description={t['compliance.subtitle']}
        >
          <Card className="mb-10">
            <CardHeader>
              <CardTitle>为什么有这一页</CardTitle>
              <CardDescription>
                这个项目的内核是「用可证伪的检验替代不可证伪的自报」。如果展示站本身用不可核实的表述，
                那它就在否定自己研究的东西。所以这里把成果状态、阴性结果、验证范围与许可逐条写明，
                并附上依据文件。
              </CardDescription>
            </CardHeader>
          </Card>

          <div className="flex flex-col gap-10">
            {grouped.map((group) => (
              <section
                key={group.category}
                aria-labelledby={`compliance-${group.category}`}
                className={`flex flex-col gap-4${group.category === 'negative' ? ' surface-film grain p-6' : ''}`}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <h2
                    id={`compliance-${group.category}`}
                    className={`font-serif text-2xl font-bold${group.category === 'negative' ? ' text-film-fg' : ' text-fg'}`}
                  >
                    {CATEGORY_LABEL[group.category]}
                  </h2>
                  {group.category === 'negative' ? (
                    <>
                      <span className="label-num text-film-fg-muted">{group.items.length}</span>
                      <Stamp label="按原样公开" tone="negative" />
                    </>
                  ) : (
                    <Badge variant={CATEGORY_BADGE[group.category]}>{group.items.length}</Badge>
                  )}
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  {group.items.map((statement) => (
                    <Reveal key={statement.id}>
                      <Card className="h-full">
                        <CardHeader>
                          <CardTitle className="text-base">{statement.title[locale]}</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-3">
                          <p className="text-sm leading-relaxed text-fg">{statement.body[locale]}</p>
                          <p className="font-mono text-xs leading-relaxed text-fg-subtle">
                            依据：{statement.basis}
                          </p>
                        </CardContent>
                      </Card>
                    </Reveal>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </Section>

        <Section index="02" id="s2"
          eyebrow="边界"
          title="不可写清单"
          description="这些说法目前没有依据，不能出现在对外材料里。左列是禁止写法，右列是可以用的替代写法。"
        >
          <DataTable
            columns={[...FORBIDDEN_COLUMNS]}
            rows={compliance.forbidden.map((entry) => ({
              // 不可写清单只维护中文原文：它是逐字核对的清单，翻译会引入口径漂移。
              forbidden: entry.forbidden.zh,
              reason: entry.reason.zh,
              replacement: entry.replacement.zh,
            }))}
            caption={`${compliance.forbidden.length} 条禁止用法`}
          />
          <p className="mt-6 text-sm leading-relaxed text-fg-muted">
            这张表是自检工具，不是免责声明：站内每个对外数字都经由统一的口径源输出，
            构建期会扫描是否出现左列的写法，命中即失败。
          </p>
        </Section>
    </FolioLayout>
  );
}
