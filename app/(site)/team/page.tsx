import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { getSite, getTeam } from '@/lib/content';
import { OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { DossierCover } from '@/components/dossier/DossierCover';
import { FolioLayout } from '@/components/dossier/FolioLayout';
import { Marginalia, MarginalNote } from '@/components/dossier/Marginalia';
import { getFolioByHref } from '@/lib/folio';
import type { Locale } from '@/lib/i18n/config';

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const title = t['team.title'];
  const description = t['team.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/team' },
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      url: '/team',
      title,
      description,
      images: [ogImagePath({ title, subtitle: description, kicker: 'Team', locale })],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

/** 表格外框：与 components/viz/DataTable 同一套视觉，但这里需要行标题（th scope="row"）。 */
const TABLE_SHELL = 'overflow-x-auto rounded-lg border border-line';
const TABLE = 'w-full border-collapse text-sm';
const TH_COL = 'border-b border-line bg-surface-2 px-3 py-2.5 text-left font-medium whitespace-nowrap text-fg-muted';
const TH_ROW = 'border-b border-line px-3 py-2.5 text-left align-top font-medium whitespace-nowrap text-fg-muted';
const TD = 'border-b border-line px-3 py-2.5 align-top text-fg';

/**
 * 专业与职称：数据层目前只存中文串，这里做术语对照（这是翻译，不是新数据）；
 * 未登记的取值原样回退，绝不猜。数据层改成 {zh,en} 之后走同一入口，页面无需再改。
 */
const TERM_EN: Readonly<Record<string, string>> = {
  医学影像学: 'Medical Imaging',
  临床医学: 'Clinical Medicine',
  教授: 'Professor',
  副教授: 'Associate Professor',
};

type TermValue = string | { zh: string; en?: string };

function term(value: TermValue, locale: Locale): string {
  if (typeof value !== 'string') {
    return locale === 'zh' ? value.zh : (value.en ?? value.zh);
  }

  return locale === 'zh' ? value : (TERM_EN[value] ?? value);
}

interface TeamCopy {
  toc: { lead: string; advisors: string; members: string };
  leadEyebrow: string;
  leadDesc: string;
  advisorsTitle: string;
  advisorsEyebrow: string;
  advisorsDesc: string;
  advisorsCaption: string;
  membersTitle: string;
  membersEyebrow: string;
  membersDesc: string;
  membersCaption: string;
  fieldLabel: string;
  nameLabel: string;
  titleLabel: string;
  notProvided: string;
  orcidNote: string;
  structureTitle: string;
  structureNote: string;
  aside: { independence: string; structure: string; scope: string };
}

const COPY: Record<Locale, TeamCopy> = {
  zh: {
    toc: { lead: '项目负责人', advisors: '两位指导教师', members: '成员与分工' },
    leadEyebrow: '身份',
    leadDesc: '只列可核实字段：姓名、专业、单位、研究方向、分工与 ORCID。没有履历叙述。',
    advisorsTitle: '两位指导教师',
    advisorsEyebrow: '方法学指导',
    advisorsDesc: '影像判读合理性与判读标准方法学各由一位把关。字段逐项对齐，空着的就如实写「未提供」。',
    advisorsCaption: '两位指导教师的职称、单位、研究方向与 ORCID 状态',
    membersTitle: '成员与分工',
    membersEyebrow: '分工',
    membersDesc: '六名成员的分工与重点，与申报书一致；只列可核实的字段，不写个人履历。',
    membersCaption: '{count} 名成员的分工与重点',
    fieldLabel: '字段',
    nameLabel: '姓名',
    titleLabel: '职称',
    notProvided: '未提供',
    orcidNote:
      '负责人的 ORCID 取自站点元数据；两位指导教师目前没有在站内登记的 ORCID，因此写「未提供」而不是留空或猜测。',
    structureTitle: '专业结构的诚实说明',
    structureNote:
      '这一点在评审时最容易被问穿：人少、专业窄，工具开发与统计判定都压在负责人与指导教师身上。写明它，比让评审自己发现要好。',
    aside: {
      independence: '本卷自成一份，不依赖其他卷。',
      structure: '分工与学科结构按申报书如实列出。',
      scope: '关键数字经 lib/claims 输出，带口径与禁止用法。',
    },
  },
  en: {
    toc: { lead: 'Principal investigator', advisors: 'Two advisors', members: 'Members and roles' },
    leadEyebrow: 'Identity',
    leadDesc: 'Only verifiable fields: name, major, affiliation, research focus, role and ORCID. No CV prose.',
    advisorsTitle: 'Two advisors',
    advisorsEyebrow: 'Methodological guidance',
    advisorsDesc:
      'One advisor safeguards the plausibility of image interpretation, the other the methodology of reading standards. Fields are aligned item by item; anything missing is stated as not provided.',
    advisorsCaption: 'Title, affiliation, research focus and ORCID status of both advisors',
    membersTitle: 'Members and roles',
    membersEyebrow: 'Work split',
    membersDesc:
      'The work split and focus of all six members, matching the application. Only verifiable fields are listed; no CV prose.',
    membersCaption: 'Work split and focus of the {count} members',
    fieldLabel: 'Field',
    nameLabel: 'Name',
    titleLabel: 'Title',
    notProvided: 'Not provided',
    orcidNote:
      "The principal investigator's ORCID comes from the site metadata; neither advisor has an ORCID registered on this site, so it is written as not provided rather than left empty or guessed.",
    structureTitle: 'An honest note on the disciplinary structure',
    structureNote:
      'This is the easiest thing to be questioned on in review: a small team, a narrow discipline, and both tool development and statistical judgement resting on the principal investigator and the advisors. Stating it is better than letting a reviewer discover it.',
    aside: {
      independence: 'This volume stands on its own; no other volume is required.',
      structure: 'The work split and disciplinary structure follow the application as-is.',
      scope: 'Key numbers are emitted through lib/claims with their basis.',
    },
  },
};

export default async function TeamPage(): Promise<React.ReactElement> {
  const [locale, t, team, site] = await Promise.all([
    getLocale(),
    getServerDictionary(),
    getTeam(),
    getSite(),
  ]);

  const copy = COPY[locale];
  const orcidLink = site.social.find((item) => item.kind === 'orcid');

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
        ...(person === team.lead ? { sameAs: orcidLink === undefined ? [] : [orcidLink.href] } : {}),
      },
    })),
  };

  const folio = getFolioByHref('/team');
  const toc = [
    { id: 'lead', label: copy.toc.lead },
    { id: 'advisors', label: copy.toc.advisors },
    { id: 'members', label: copy.toc.members },
  ];

  const aside = (
    <Marginalia title={locale === 'zh' ? '边注' : 'Margin'}>
      <MarginalNote term={locale === 'zh' ? '独立性' : 'Independence'}>{copy.aside.independence}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '要点' : 'Key point'}>{copy.aside.structure}</MarginalNote>
      <MarginalNote term={locale === 'zh' ? '口径' : 'Scope'}>{copy.aside.scope}</MarginalNote>
    </Marginalia>
  );

  return (
    <>
      <FolioLayout aside={aside} toc={toc} folioNo={folio?.no} folioTitle={folio?.title[locale]}>
        <div className="flex flex-col gap-2 pt-8">
          <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['team.title'] }]} />
          {folio === undefined ? null : <DossierCover folio={folio} />}
        </div>

        <Section
          id="lead"
          index="01"
          eyebrow={copy.leadEyebrow}
          title={t['team.lead']}
          description={copy.leadDesc}
        >
          {/* 负责人字段用 <dl> 逐项对齐：只有可核实项，没有履历叙述。 */}
          <dl className="grid gap-x-8 gap-y-4 border-t border-line pt-5 sm:grid-cols-[10rem_1fr]">
            <div className="flex flex-col gap-1 sm:contents">
              <dt className="eyebrow text-fg-subtle">{copy.nameLabel}</dt>
              <dd className="text-sm text-fg">
                {/* 人名是中文原名：无论页面语言都标 zh-CN，读屏才不会按英文发音瞎念。 */}
                <span lang="zh-CN">{team.lead.name}</span>
                <span className="ml-2 font-sans text-sm font-normal text-fg-muted">{team.lead.nameEn}</span>
              </dd>
            </div>
            <div className="flex flex-col gap-1 sm:contents">
              <dt className="eyebrow text-fg-subtle">{t['team.major']}</dt>
              <dd className="text-sm text-fg">{term(team.lead.major, locale)}</dd>
            </div>
            <div className="flex flex-col gap-1 sm:contents">
              <dt className="eyebrow text-fg-subtle">{t['team.affiliation']}</dt>
              <dd className="text-sm text-fg">{site.lead.affiliation[locale]}</dd>
            </div>
            <div className="flex flex-col gap-1 sm:contents">
              <dt className="eyebrow text-fg-subtle">{t['team.focus']}</dt>
              <dd className="text-sm leading-relaxed text-fg">{team.lead.focus[locale]}</dd>
            </div>
            <div className="flex flex-col gap-1 sm:contents">
              <dt className="eyebrow text-fg-subtle">{t['team.role']}</dt>
              <dd className="text-sm leading-relaxed text-fg">{team.lead.role[locale]}</dd>
            </div>
            <div className="flex flex-col gap-1 sm:contents">
              <dt className="eyebrow text-fg-subtle">{t['team.orcid']}</dt>
              <dd className="text-sm text-fg">
                {orcidLink === undefined ? (
                  <span className="text-fg-muted">{copy.notProvided}</span>
                ) : (
                  <a
                    href={orcidLink.href}
                    className="label-num text-brand underline-offset-4 transition-colors duration-fast hover:text-fg hover:underline"
                  >
                    {site.lead.orcid}
                  </a>
                )}
              </dd>
            </div>
          </dl>
        </Section>

        <Section
          id="advisors"
          index="02"
          eyebrow={copy.advisorsEyebrow}
          title={copy.advisorsTitle}
          description={copy.advisorsDesc}
        >
          <div className={TABLE_SHELL}>
            <table className={TABLE}>
              <caption className="px-4 py-3 text-left text-xs text-fg-subtle">{copy.advisorsCaption}</caption>
              <thead>
                <tr>
                  <th scope="col" className={TH_COL}>
                    {copy.fieldLabel}
                  </th>
                  {team.advisors.map((advisor) => (
                    <th key={advisor.name} scope="col" className={TH_COL} lang="zh-CN">
                      {advisor.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="[&>tr:last-child>*]:border-b-0">
                <tr>
                  <th scope="row" className={TH_ROW}>
                    {copy.titleLabel}
                  </th>
                  {team.advisors.map((advisor) => (
                    <td key={advisor.name} className={TD}>
                      {term(advisor.title, locale)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className={TH_ROW}>
                    {t['team.affiliation']}
                  </th>
                  {team.advisors.map((advisor) => (
                    <td key={advisor.name} className={TD}>
                      {advisor.affiliation[locale]}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className={TH_ROW}>
                    {t['team.focus']}
                  </th>
                  {team.advisors.map((advisor) => (
                    <td key={advisor.name} className={TD}>
                      {advisor.focus[locale]}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className={TH_ROW}>
                    {t['team.role']}
                  </th>
                  {team.advisors.map((advisor) => (
                    <td key={advisor.name} className={TD}>
                      {advisor.role[locale]}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className={TH_ROW}>
                    {t['team.orcid']}
                  </th>
                  {team.advisors.map((advisor) => (
                    <td key={advisor.name} className={`${TD} text-fg-muted`}>
                      {copy.notProvided}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-3xl text-xs leading-relaxed text-fg-subtle">{copy.orcidNote}</p>
        </Section>

        <Section
          id="members"
          index="03"
          eyebrow={copy.membersEyebrow}
          title={copy.membersTitle}
          description={copy.membersDesc}
        >
          <div className={TABLE_SHELL}>
            <table className={TABLE}>
              <caption className="px-4 py-3 text-left text-xs text-fg-subtle">
                {copy.membersCaption.replace('{count}', String(team.members.length))}
              </caption>
              <thead>
                <tr>
                  <th scope="col" className={TH_COL}>
                    {copy.nameLabel}
                  </th>
                  <th scope="col" className={TH_COL}>
                    {t['team.major']}
                  </th>
                  <th scope="col" className={TH_COL}>
                    {t['team.role']}
                  </th>
                  <th scope="col" className={TH_COL}>
                    {t['team.focus']}
                  </th>
                </tr>
              </thead>
              <tbody className="[&>tr:last-child>*]:border-b-0">
                {team.members.map((member) => (
                  <tr key={member.name}>
                    {/* 姓名是这一行的标题：用 th scope="row"，读屏器会把其余列读成它的值。 */}
                    <th scope="row" className={`${TH_ROW} text-fg`} lang="zh-CN">
                      {member.name}
                    </th>
                    <td className={TD}>{term(member.major, locale)}</td>
                    <td className={`${TD} leading-relaxed`}>{member.role[locale]}</td>
                    <td className={`${TD} leading-relaxed`}>{member.focus[locale]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="surface-paper mt-8 flex flex-col gap-2 p-5">
            <h3 className="font-serif text-base font-semibold text-fg">{copy.structureTitle}</h3>
            <p className="max-w-3xl text-sm leading-relaxed text-fg-muted">{team.structure[locale]}</p>
            <p className="max-w-3xl text-sm leading-relaxed text-fg-muted">{copy.structureNote}</p>
          </div>
        </Section>
      </FolioLayout>
      <script type="application/ld+json">{JSON.stringify(peopleJsonLd)}</script>
    </>
  );
}
