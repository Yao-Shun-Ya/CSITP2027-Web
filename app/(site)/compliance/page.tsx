import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { Card, CardContent } from '@/components/ui/card';
import { CopyButton } from '@/components/ui/copy-button';
import { Badge } from '@/components/ui/badge';
import { DataTable } from '@/components/viz/DataTable';
import type { DataTableColumn } from '@/components/viz/DataTable';
import { getCompliance, getSite } from '@/lib/content';
import { claimContext } from '@/lib/claims';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { DossierCover } from '@/components/dossier/DossierCover';
import { FolioLayout } from '@/components/dossier/FolioLayout';
import { Marginalia, MarginalNote } from '@/components/dossier/Marginalia';
import { Stamp } from '@/components/dossier/Stamp';
import { getFolioByHref } from '@/lib/folio';
import { getSiteUrl, OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';
import type { Locale } from '@/lib/i18n/config';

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
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      url: '/compliance',
      title,
      description,
      images: [ogImagePath({ title, subtitle: description, kicker: 'Compliance', locale })],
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

/** 不可写清单的列 key：列标题随 locale 取，顺序固定。 */
const FORBIDDEN_COLUMN_KEYS = ['forbidden', 'reason', 'replacement'] as const;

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
  /** 说明「依据」行是仓库内路径、文件名保持原名；英文读者不会把它当成可点击链接。 */
  basisNote: string;
  categoryCount: string;
  negativeCount: string;
  negativeStamp: string;
  forbiddenDesc: string;
  forbiddenCaption: string;
  forbiddenCount: string;
  /** 不可写清单的三列标题：数据层只维护中文原文，列标题仍随语言走。 */
  forbiddenColumns: { forbidden: string; reason: string; replacement: string };
  /** 说明三列是被禁止的中文原话，按原样引用；翻译会丢掉「被禁止的写法」本身。 */
  forbiddenLangNote: string;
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
    basisNote:
      '「依据」行是仓库内路径，文件名保持原名（中文文件名就是仓库里的真实文件名，改了就对不上）；可以直接拿去仓库里逐条核对。',
    categoryCount: '{count} 条',
    negativeCount: '{count} 条按原样公开',
    negativeStamp: '按原样公开',
    forbiddenDesc: '这些说法目前没有依据，不能出现在对外材料里。左列是禁止写法，中列是原因，最右列是可以用的替代说法。',
    forbiddenCaption: '不可写清单：禁止说法、原因与可替代说法',
    forbiddenCount: '{count} 条',
    forbiddenColumns: { forbidden: '禁止说法', reason: '原因', replacement: '可替代说法' },
    forbiddenLangNote:
      '禁止的是中文逐字写法，构建期扫描的也是这些中文原句；中文原文（content/compliance.json）为准，本表的译文只是说明，不是被禁止的模式本身。',
    forbiddenNote:
      '这张表是自检工具，不是免责声明：站内关键数字都经由统一的口径源输出，构建期会扫描是否出现左列的写法，命中即失败。',
    citeEyebrow: '引用',
    citeTitle: '如何引用本页',
    citeDesc: '引用只填四项已核实的字段：项目名、负责人、年份、URL。本项目没有可引用的论文 DOI，也没有期刊与分区信息。',
    citeBibLabel: 'BibTeX',
    citeTextLabel: '纯文本',
    citeCopy: '复制引用格式',
    citeNote:
      '年份取内容更新时间；URL 取站点根地址加本页路径，部署时由 NEXT_PUBLIC_SITE_URL 决定。若该变量未设置，地址会回退为本机 http://localhost:3000，仅供本地预览，上线前必须设置。',
    basisLabel: '依据（仓库内路径）',
    aside: {
      independence: '本卷自成一份，不依赖其他卷。',
      basis: '每条声明都给出依据与可替代说法。',
      cite: '引用只填项目名、负责人、年份、URL；无 DOI、无期刊。',
      scope: '关键数字经 lib/claims 输出，带口径与禁止用法。',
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
    basisNote:
      'The Basis line is a repository path. File names are kept as they are — the Chinese file names are the real names in the repository, and renaming them would break the trail — so you can check each entry against the repository directly.',
    categoryCount: '{count} statements',
    negativeCount: '{count} published as they are',
    negativeStamp: 'Published as-is',
    forbiddenDesc:
      'These wordings have no support and must not appear in outward-facing material. The left column is banned wording, the middle column gives the reason, and the rightmost column is the safe replacement.',
    forbiddenCaption: 'Do-not-write list: banned wording, reason and safe replacement',
    forbiddenCount: '{count} entries',
    forbiddenColumns: { forbidden: 'Banned wording', reason: 'Reason', replacement: 'Safe replacement' },
    forbiddenLangNote:
      'What is banned is the exact Chinese wording, and the build scans source text for those literal strings; the Chinese original in content/compliance.json stays authoritative, and any English text in this table is an explanation rather than the banned pattern itself.',
    forbiddenNote:
      'This table is a self-check tool, not a disclaimer: key numbers go through the single source of claim wording, and the build scans for the left column and fails on a hit.',
    citeEyebrow: 'Citation',
    citeTitle: 'How to cite this page',
    citeDesc:
      'Only four verified fields are used: project name, principal investigator, year and URL. There is no citable paper DOI and no journal or quartile information.',
    citeBibLabel: 'BibTeX',
    citeTextLabel: 'Plain text',
    citeCopy: 'Copy citation',
    citeNote:
      'The year is the content update year; the URL is the site root plus this page path, determined at build time by NEXT_PUBLIC_SITE_URL. If that variable is unset the URL falls back to http://localhost:3000 for local preview only; it must be set before a public release.',
    basisLabel: 'Basis (repository path)',
    aside: {
      independence: 'This volume stands on its own; no other volume is required.',
      basis: 'Every statement carries a basis and a safe replacement.',
      cite: 'Citations use only project, PI, year and URL; no DOI and no journal.',
      scope: 'Key numbers are emitted through lib/claims with their basis.',
    },
  },
};

/** 把占位符替换成数字：不写死数字，也不把模板串泄漏到页面上。 */
function fill(template: string, count: number): string {
  return template.replace('{count}', String(count));
}

/** 数据层可能给纯字符串（仓库路径）或 {zh,en}：两种形态都按 locale 取，缺 en 时回退中文。 */
type Localizable = string | { zh: string; en?: string };

function pick(value: Localizable, locale: Locale): string {
  if (typeof value === 'string') {
    return value;
  }

  return locale === 'zh' ? value.zh : (value.en ?? value.zh);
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
  /** 不可写清单的列标题随语言走：三列内容本身是中文逐字引文（见 forbiddenLangNote）。 */
  const forbiddenColumns: DataTableColumn[] = FORBIDDEN_COLUMN_KEYS.map((key) => ({
    key,
    label: copy.forbiddenColumns[key],
  wrap: true,
  }));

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
   * 引用块只使用已核实字段。URL 不编造域名：部署时的根地址由
   * NEXT_PUBLIC_SITE_URL 决定（与 sitemap / robots / metadataBase 共用 getSiteUrl()）。
   */
  const pageUrl = `${getSiteUrl()}/compliance`;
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
          <p className="max-w-3xl text-xs leading-relaxed text-fg-subtle">{copy.basisNote}</p>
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
                          <dd className="text-xs leading-relaxed break-words text-fg-subtle">
                            <code className="font-mono" lang="zh-CN">
                              {pick(statement.basis, locale)}
                            </code>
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
                    <dd className="text-xs leading-relaxed break-words text-fg-subtle">
                      <code className="font-mono" lang="zh-CN">
                        {pick(statement.basis, locale)}
                      </code>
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
          columns={forbiddenColumns}
          rows={compliance.forbidden.map((entry) => ({
            /*
             * 不可写清单是逐字核对的清单：中文原文是唯一被禁止的对象，英文只是说明。
             * 数据层已开始给 forbidden/reason/replacement 补 en；schema 一旦放行（lib/content/schema.ts
             * 的 zhOnlyText 需改成 localizedTextSchema），这里的 pick 会自动取到英文，无需再改页面。
             */
            forbidden: pick(entry.forbidden, locale),
            reason: pick(entry.reason, locale),
            replacement: pick(entry.replacement, locale),
          }))}
          caption={`${copy.forbiddenCaption} · ${fill(copy.forbiddenCount, compliance.forbidden.length)}`}
        />
        <p className="mt-6 max-w-3xl text-sm leading-relaxed text-fg-muted">{copy.forbiddenLangNote}</p>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-fg-muted">{copy.forbiddenNote}</p>
      </Section>

      <Section
        index="04"
        id="cite"
        eyebrow={copy.citeEyebrow}
        title={copy.citeTitle}
        description={copy.citeDesc}
      >
        <div className="grid gap-6 lg:grid-cols-2">
          {/*
           * 窄屏防溢出：grid 子项默认 min-width:auto，BibTeX 的长行会把轨道撑到 746px，
           * 卡片右半与复制按钮一起跑到屏外。min-w-0 让卡片能收缩，pre 自己内部横向滚动。
           */}
          <Card className="min-w-0">
            <CardContent className="flex min-w-0 flex-col gap-3 pt-5">
              <div className="flex min-w-0 items-center justify-between gap-3">
                <h3 className="eyebrow min-w-0 text-fg-subtle">{copy.citeBibLabel}</h3>
                <CopyButton
                  value={bibtex}
                  label={locale === 'en' ? `${copy.citeCopy}: ${copy.citeBibLabel}` : `${copy.citeCopy}：${copy.citeBibLabel}`}
                />
              </div>
              <pre tabIndex={0} className="max-w-full min-w-0 overflow-x-auto rounded-md border border-line bg-surface-2 p-4 font-mono text-xs leading-relaxed whitespace-pre text-fg">
                <code>{bibtex}</code>
              </pre>
            </CardContent>
          </Card>

          <Card className="min-w-0">
            <CardContent className="flex min-w-0 flex-col gap-3 pt-5">
              <div className="flex min-w-0 items-center justify-between gap-3">
                <h3 className="eyebrow min-w-0 text-fg-subtle">{copy.citeTextLabel}</h3>
                <CopyButton
                  value={plainCitation}
                  label={locale === 'en' ? `${copy.citeCopy}: ${copy.citeTextLabel}` : `${copy.citeCopy}：${copy.citeTextLabel}`}
                />
              </div>
              <pre tabIndex={0} className="max-w-full min-w-0 overflow-x-auto rounded-md border border-line bg-surface-2 p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap text-fg">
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
