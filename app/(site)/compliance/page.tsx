import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { Card, CardContent } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { Badge } from '@/components/ui/badge';
import { DataTable, type DataTableColumn } from '@/components/viz';
import { getCompliance, getSite } from '@/lib/content';
import { claimContext } from '@/lib/claims';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { DossierCover, FolioLayout, Marginalia, MarginalNote, Stamp } from '@/components/dossier';
import { getFolioByHref } from '@/lib/folio';
import type { Locale } from '@/lib/i18n/config';

export const dynamic = 'force-static';

/**
 * 这一页只有一个名字：「口径与声明」。
 *
 * 审查报告 P2-9：顶栏导航、面包屑、封面 H1、首节 H2 出现了两个版本
 * （「口径与声明」与「口径与阴性结果声明」）。这是全站唯一一处「口径」自相矛盾，
 * 必须统一。messages/*.json 是共享文件、不在本次改动范围内，
 * 所以在页面内用这份覆盖，并在交付说明里列出需要同步的两个 key：
 *   messages/zh.json  compliance.title -> 「口径与声明」
 *   messages/en.json  compliance.title -> 「Compliance」（与 site.json 的 nav 标签一致）
 * 「阴性结果」降级为第二节标题，不再出现在页面标题里。
 */
const PAGE_TITLE: Record<Locale, string> = {
  zh: '口径与声明',
  en: 'Compliance',
};

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([getLocale(), getServerDictionary()]);
  const title = PAGE_TITLE[locale];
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

/** 去掉 negative：它单独成节，标题就是「阴性结果」。 */
const MAIN_CATEGORIES: readonly Category[] = ['status', 'scope', 'ethics', 'license'];

const CATEGORY_LABEL_KEY: Record<
  Category,
  | 'compliance.category.status'
  | 'compliance.category.negative'
  | 'compliance.category.scope'
  | 'compliance.category.license'
  | 'compliance.category.ethics'
> = {
  status: 'compliance.category.status',
  negative: 'compliance.category.negative',
  scope: 'compliance.category.scope',
  ethics: 'compliance.category.ethics',
  license: 'compliance.category.license',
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

/**
 * 页面级文案：messages/*.json 里没有这一版信息架构需要的键，
 * 按 WORK_RULES 第四节「可以在自己的页面里内联新增文案」处理，中英双份齐全。
 */
interface ComplianceCopy {
  toc: { statements: string; negative: string; forbidden: string; cite: string };
  s1Title: string;
  s1Desc: string;
  introEyebrow: string;
  introBody: string;
  categoryCount: string;
  negativeCount: string;
  negativeStamp: string;
  forbiddenDesc: string;
  forbiddenCaption: string;
  forbiddenCount: string;
  forbiddenNote: string;
  citeEyebrow: string;
  citeTitle: string;
  citeDesc: string;
  citeBibLabel: string;
  citeTextLabel: string;
  citeCopy: string;
  citeNote: string;
  basisLabel: string;
  aside: { independence: string; basis: string; cite: string; scope: string };
}

const COPY: Record<Locale, ComplianceCopy> = {
  zh: {
    toc: { statements: '逐条声明', negative: '阴性结果', forbidden: '不可写清单', cite: '如何引用本页' },
    s1Title: '每条声明都有依据',
    s1Desc: '成果状态、验证范围、伦理与许可逐条写明，并附上可以自己去核的依据文件。',
    introEyebrow: '为什么有这一页',
    introBody:
      '这个项目的内核是「用可证伪的检验替代不可证伪的自报」。如果展示站本身用不可核实的表述，那它就在否定自己研究的东西。所以这里把成果状态、阴性结果、验证范围与许可逐条写明，并附上依据文件。',
    categoryCount: '{count} 条',
    negativeCount: '{count} 条按原样公开',
    negativeStamp: '按原样公开',
    forbiddenDesc: '这些说法目前没有依据，不能出现在对外材料里。左列是禁止写法，右列是可以用的替代写法。',
    forbiddenCaption: '不可写清单：禁止说法、原因与可替代说法',
    forbiddenCount: '{count} 条',
    forbiddenNote:
      '这张表是自检工具，不是免责声明：站内每个对外数字都经由统一的口径源输出，构建期会扫描是否出现左列的写法，命中即失败。',
    citeEyebrow: '引用',
    citeTitle: '如何引用本页',
    citeDesc: '引用只填四项已核实的字段：项目名、负责人、年份、URL。本项目没有可引用的论文 DOI，也没有期刊与分区信息。',
    citeBibLabel: 'BibTeX',
    citeTextLabel: '纯文本',
    citeCopy: '复制引用格式',
    citeNote:
      '年份取内容更新时间；URL 取站点根地址加本页路径，部署时由 NEXT_PUBLIC_SITE_URL 决定。若该变量未设置，下面的地址就是相对路径，请按实际部署地址补全后再对外引用。',
    basisLabel: '依据',
    aside: {
      independence: '本卷自成一份，不依赖其他卷。',
      basis: '每条声明都给出依据与可替代说法。',
      cite: '引用只填项目名、负责人、年份、URL；无 DOI、无期刊。',
      scope: '页面上的数字全部经 lib/claims 输出，并带出处。',
    },
  },
  en: {
    toc: { statements: 'Statements', negative: 'Negative results', forbidden: 'Do-not-write list', cite: 'How to cite' },
    s1Title: 'Every statement has a basis',
    s1Desc:
      'Status, validation scope, ethics and licences are stated one by one, each with a basis document you can check yourself.',
    introEyebrow: 'Why this page exists',
    introBody:
      'The core of this project is replacing unfalsifiable self-reports with falsifiable tests. A showcase site that used unverifiable wording would contradict the thing it studies. So status, negative results, validation scope and licences are set out item by item, with their basis documents.',
    categoryCount: '{count}',
    negativeCount: '{count} published as they are',
    negativeStamp: 'Published as-is',
    forbiddenDesc:
      'These wordings have no support and must not appear in outward-facing material. The left column is banned; the right column is the safe replacement.',
    forbiddenCaption: 'Do-not-write list: banned wording, reason and safe replacement',
    forbiddenCount: '{count}',
    forbiddenNote:
      'This table is a self-check tool, not a disclaimer: every outward-facing number goes through the single source of claim wording, and the build scans for the left column and fails on a hit.',
    citeEyebrow: 'Citation',
    citeTitle: 'How to cite this page',
    citeDesc:
      'Only four verified fields are used: project name, principal investigator, year and URL. There is no citable paper DOI and no journal or quartile information.',
    citeBibLabel: 'BibTeX',
    citeTextLabel: 'Plain text',
    citeCopy: 'Copy citation',
    citeNote:
      'The year is the content update year; the URL is the site root plus this page path, determined at build time by NEXT_PUBLIC_SITE_URL. If that variable is unset the path below is relative — complete it with the real deployment address before citing.',
    basisLabel: 'Basis',
    aside: {
      independence: 'This volume stands on its own; no other volume is required.',
      basis: 'Every statement carries a basis and a safe replacement.',
      cite: 'Citations use only project, PI, year and URL; no DOI and no journal.',
      scope: 'Every number on this site is emitted through lib/claims with its basis.',
    },
  },
};

/** 把占位符替换成数字：不写死数字，也不把模板串泄漏到页面上。 */
function fill(template: string, count: number): string {
  return template.replace('{count}', String(count));
}

export default async function CompliancePage(): Promise<React.ReactElement> {
  const [locale, t, compliance, site] = await Promise.all([
    getLocale(),
    getServerDictionary(),
    getCompliance(),
    getSite(),
  ]);

  const copy = COPY[locale];
  const pageTitle = PAGE_TITLE[locale];

  const grouped = MAIN_CATEGORIES.map((category) => ({
    category,
    items: compliance.statements.filter((statement) => statement.category === category),
  })).filter((group) => group.items.length > 0);

  const negative = compliance.statements.filter((statement) => statement.category === 'negative');

  const folio = getFolioByHref('/compliance');
  const toc = [
    { id: 'statements', label: copy.toc.statements },
    { id: 'negative', label: copy.toc.negative },
    { id: 'forbidden', label: copy.toc.forbidden },
    { id: 'cite', label: copy.toc.cite },
  ];

  /**
   * 引用块只使用已核实字段。URL 不编造域名：部署时的根地址由环境变量给出，
   * 未设置时如实显示相对路径，让读者知道还需要补什么。
   */
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/$/, '');
  const pageUrl = `${siteUrl}/compliance`;
  const year = site.updatedAt.slice(0, 4);
  const projectName = locale === 'zh' ? site.project.name.zh : site.project.name.en;
  // BibTeX 按拉丁名惯例写；纯文本引用按当前语言用对应姓名。两者都是站内已核实字段。
  const bibAuthor = site.lead.nameEn;
  const citationAuthor = locale === 'zh' ? site.lead.name : site.lead.nameEn;
  const statusNote = claimContext('project.papers_published', locale);

  const bibtex = [
    '@misc{csitp-dossier-compliance,',
    `  author       = {${bibAuthor}},`,
    `  title        = {${projectName}: ${pageTitle}},`,
    `  year         = {${year}},`,
    `  howpublished = {\\url{${pageUrl}}},`,
    `  note         = {${copy.citeTitle}. ${statusNote}}`,
    '}',
  ].join('\n');

  const plainCitation =
    locale === 'zh'
      ? `${citationAuthor}. ${projectName}：${pageTitle}[EB/OL]. ${year}. ${pageUrl}. 说明：${statusNote}；无 DOI，无期刊与分区信息。`
      : `${citationAuthor}. ${projectName}: ${pageTitle} [EB/OL]. ${year}. ${pageUrl}. Note: ${statusNote}; no DOI and no journal or quartile information.`;

  const aside = (
    <Marginalia title={locale === 'zh' ? '边注' : 'Margin'}>
      <MarginalNote term={locale === 'zh' ? '独立性' : 'Independence'}>{copy.aside.independence}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '要点' : 'Key point'}>{copy.aside.basis}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '引用' : 'Citation'}>{copy.aside.cite}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '口径' : 'Scope'}>{copy.aside.scope}</MarginalNote>
    </Marginalia>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
      <div className="flex flex-col gap-2 pt-8">
        <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: pageTitle }]} />
        {/* 封面 H1 用 folio.title（与顶栏、面包屑同一份），首节标题另起，避免同屏两个同名大标题。 */}
        {folio === undefined ? null : <DossierCover folio={folio} />}
      </div>

      <Section
        index="01"
        id="statements"
        eyebrow={t['compliance.statements']}
        title={copy.s1Title}
        description={copy.s1Desc}
      >
        <div className="surface-paper mb-10 flex flex-col gap-2 p-5">
          <p className="eyebrow text-fg-subtle">{copy.introEyebrow}</p>
          <p className="max-w-3xl text-sm leading-relaxed text-fg-muted">{copy.introBody}</p>
        </div>

        <div className="flex flex-col gap-12">
          {grouped.map((group) => (
            <section key={group.category} aria-labelledby={`compliance-${group.category}`} className="flex flex-col gap-5">
              <div className="flex flex-wrap items-baseline gap-3">
                <h3
                  id={`compliance-${group.category}`}
                  className="font-serif text-xl leading-snug font-bold text-fg"
                >
                  {t[CATEGORY_LABEL_KEY[group.category]]}
                </h3>
                <Badge variant={CATEGORY_BADGE[group.category]}>{fill(copy.categoryCount, group.items.length)}</Badge>
              </div>

              <ul className="grid gap-5 lg:grid-cols-2">
                {group.items.map((statement) => (
                  <li key={statement.id}>
                    <Card className="h-full">
                      <CardContent className="flex h-full flex-col gap-3 pt-5">
                        <h4 className="font-serif text-base leading-snug font-semibold text-fg">
                          {statement.title[locale]}
                        </h4>
                        <p className="text-sm leading-relaxed text-fg">{statement.body[locale]}</p>
                        <dl className="mt-auto flex flex-col gap-0.5 border-t border-line pt-3">
                          <dt className="eyebrow text-fg-subtle">{copy.basisLabel}</dt>
                          <dd className="font-mono text-xs leading-relaxed break-words text-fg-subtle">
                            {statement.basis}
                          </dd>
                        </dl>
                      </CardContent>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Section>

      <Section
        index="02"
        id="negative"
        eyebrow={t['nav.compliance']}
        title={t['compliance.category.negative']}
        description={t['compliance.negative.desc']}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Stamp label={copy.negativeStamp} tone="negative" />
          <span className="label-num text-fg-muted">{fill(copy.negativeCount, negative.length)}</span>
        </div>

        {/*
          阴性结果只盖一枚章：整节一个「按原样公开」，每张卡片不再重复盖章。
          红章放在浅色面上，保证文字对比度；节的边界靠标题与间距区分。
        */}
        <ul className="mt-6 grid gap-5 lg:grid-cols-2">
          {negative.map((statement) => (
            <li key={statement.id}>
              <Card className="h-full">
                <CardContent className="flex h-full flex-col gap-3 pt-5">
                  <h3 className="font-serif text-base leading-snug font-semibold text-fg">
                    {statement.title[locale]}
                  </h3>
                  <p className="text-sm leading-relaxed text-fg">{statement.body[locale]}</p>
                  <dl className="mt-auto flex flex-col gap-0.5 border-t border-line pt-3">
                    <dt className="eyebrow text-fg-subtle">{copy.basisLabel}</dt>
                    <dd className="font-mono text-xs leading-relaxed break-words text-fg-subtle">
                      {statement.basis}
                    </dd>
                  </dl>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        index="03"
        id="forbidden"
        eyebrow={t['nav.compliance']}
        title={t['compliance.forbidden']}
        description={copy.forbiddenDesc}
      >
        <DataTable
          columns={[...FORBIDDEN_COLUMNS]}
          rows={compliance.forbidden.map((entry) => ({
            // 不可写清单只维护中文原文：它是逐字核对的清单，翻译会引入口径漂移。
            forbidden: entry.forbidden.zh,
            reason: entry.reason.zh,
            replacement: entry.replacement.zh,
          }))}
          caption={`${copy.forbiddenCaption} · ${fill(copy.forbiddenCount, compliance.forbidden.length)}`}
        />
        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-fg-muted">{copy.forbiddenNote}</p>
      </Section>

      <Section
        index="04"
        id="cite"
        eyebrow={copy.citeEyebrow}
        title={copy.citeTitle}
        description={copy.citeDesc}
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardContent className="flex flex-col gap-3 pt-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="eyebrow text-fg-subtle">{copy.citeBibLabel}</h3>
                <CopyButton value={bibtex} label={copy.citeCopy} />
              </div>
              <pre tabIndex={0} className="overflow-x-auto rounded-md border border-line bg-surface-2 p-4 font-mono text-xs leading-relaxed text-fg">
                <code>{bibtex}</code>
              </pre>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex flex-col gap-3 pt-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="eyebrow text-fg-subtle">{copy.citeTextLabel}</h3>
                <CopyButton value={plainCitation} label={copy.citeCopy} />
              </div>
              <pre tabIndex={0} className="overflow-x-auto rounded-md border border-line bg-surface-2 p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap text-fg">
                <code className="font-sans">{plainCitation}</code>
              </pre>
            </CardContent>
          </Card>
        </div>

        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-fg-muted">{copy.citeNote}</p>
      </Section>
    </FolioLayout>
  );
}
