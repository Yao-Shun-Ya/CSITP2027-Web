import { SiteFooter, type FooterSite } from '@/components/layout/SiteFooter';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { Onboarding, ScrollRuler, SealRail } from '@/components/dossier';
import { PageTransition } from '@/components/motion';
import { getFolios } from '@/lib/folio';
import { getSite } from '@/lib/content';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { TrackPageView } from './_components/TrackPageView';

/** 顶栏只放这五卷：其余在右缘骑缝章、全站地图与页脚目录里。 */
const PRIMARY_NAV = ['/research', '/reversals', '/figures', '/artifacts', '/verify'] as const;

export default async function SiteLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): Promise<React.ReactElement> {
  const [site, locale, t] = await Promise.all([getSite(), getLocale(), getServerDictionary()]);

  const nav = PRIMARY_NAV.map((href) => site.nav.find((item) => item.href === href))
    .filter((item): item is NonNullable<typeof item> => item !== undefined)
    .map((item) => ({ href: item.href, label: item.label[locale] }));

  const githubHref = site.social.find((item) => item.kind === 'github')?.href ?? '';
  const orcid = site.social.find((item) => item.kind === 'orcid');
  const doi = site.social.find((item) => item.kind === 'doi');

  const folios = getFolios().map((folio) => ({
    no: folio.no,
    href: folio.href,
    title: folio.title[locale],
    question: folio.question[locale],
  }));

  const footerSite: FooterSite = {
    version: site.version,
    projectName: site.project.name.zh,
    projectNameEn: site.project.nameEn,
    description: site.description.zh,
    leadName: site.lead.name,
    orcid: site.lead.orcid,
    orcidHref: orcid?.href,
    doi: doi === undefined ? undefined : doi.label,
    doiHref: doi?.href,
    licenseCode: site.license.code,
    licenseFonts: site.license.fonts,
    updatedAt: site.updatedAt,
  };

  return (
    <div className="relative flex min-h-dvh flex-col pb-[env(safe-area-inset-bottom)]">
      <SiteHeader nav={nav} githubHref={githubHref} />
      <TrackPageView />
      <ScrollRuler />
      <SealRail folios={folios} />
      <Onboarding />
      <main id="main-content" className="flex-1 pt-16 pb-20 lg:pb-0">
        <PageTransition>{children}</PageTransition>
      </main>
      <SiteFooter site={footerSite} folios={folios} disclaimer={t['footer.disclaimer']} />
    </div>
  );
}
