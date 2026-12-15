import type { ReactNode } from 'react';
import Link from 'next/link';
import { LogoMark } from '@/components/art/LogoMark';
import { getServerDictionary } from '@/lib/i18n/server';
import { OnboardingTrigger } from '@/components/dossier/OnboardingTrigger';
import { cn } from '@/components/ui/cn';

export interface FooterLink {
  label: string;
  href: string;
  external?: boolean;
}

export interface FooterSite {
  version: string;
  projectName: string;
  projectNameEn?: string;
  description?: string;
  leadName?: string;
  orcid?: string;
  orcidHref?: string;
  doi?: string;
  doiHref?: string;
  licenseCode: string;
  licenseFonts: string;
  updatedAt: string;
}

export interface FooterFolio {
  no: string;
  href: string;
  title: string;
}

export interface FooterProps {
  site: FooterSite;
  /** 完整 12 卷目录：顶栏只放 5 项，其余在这里。 */
  folios: FooterFolio[];
  disclaimer?: string;
  className?: string;
}

/**
 * 页脚 = 卷宗目录。
 * 顶栏只留 5 项，是为了让首屏轻；页脚必须给全，否则读者没有「全站在哪」的确定感。
 */
export async function SiteFooter({ site, folios, disclaimer, className }: FooterProps): Promise<ReactNode> {
  const t = await getServerDictionary();
  return (
    <footer className={cn('border-t border-line bg-bg-elevated', className)}>
      <div className="mx-auto w-full max-w-[96rem] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="flex flex-col gap-4 lg:col-span-4">
            <div className="flex items-center gap-2.5">
              <LogoMark className="size-7 text-brand" />
              <span className="label-num font-semibold text-fg">v{site.version}</span>
            </div>
            <p className="font-serif text-lg leading-snug font-semibold text-fg">{site.projectName}</p>
            {site.projectNameEn === undefined ? null : (
              <p className="text-sm leading-relaxed text-fg-muted">{site.projectNameEn}</p>
            )}
            {site.description === undefined ? null : (
              <p className="max-w-md text-sm leading-relaxed text-fg-muted">{site.description}</p>
            )}
          </div>

          <nav aria-label={t['footer.nav']} className="lg:col-span-5">
            <h3 className="eyebrow text-fg-subtle">{t['footer.nav']}</h3>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2">
              {folios.map((folio) => (
                <li key={folio.href}>
                  <Link
                    href={folio.href}
                    className="group flex items-baseline gap-2 text-sm text-fg-muted transition-colors duration-fast hover:text-fg"
                  >
                    <span className="label-num text-fg-subtle">{folio.no}</span>
                    <span className="tick-hover">{folio.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex flex-col gap-3 lg:col-span-3">
            <h3 className="eyebrow text-fg-subtle">{t['footer.license.code']} / {t['footer.license.fonts']}</h3>
            <dl className="flex flex-col gap-2 text-sm text-fg-muted">
              <div className="flex flex-col">
                <dt className="eyebrow text-fg-subtle">{t['footer.license.code']}</dt>
                <dd className="label-num">{site.licenseCode}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="eyebrow text-fg-subtle">{t['footer.license.fonts']}</dt>
                <dd className="label-num">{site.licenseFonts}</dd>
              </div>
              {site.orcid === undefined ? null : (
                <div className="flex flex-col">
                  <dt className="eyebrow text-fg-subtle">ORCID</dt>
                  <dd className="label-num">
                    {site.orcidHref === undefined ? (
                      site.orcid
                    ) : (
                      <a
                        href={site.orcidHref}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="transition-colors duration-fast hover:text-fg"
                      >
                        {site.orcid}
                      </a>
                    )}
                  </dd>
                </div>
              )}
              {site.doi === undefined ? null : (
                <div className="flex flex-col">
                  <dt className="eyebrow text-fg-subtle">DOI</dt>
                  <dd className="label-num">
                    {site.doiHref === undefined ? (
                      site.doi
                    ) : (
                      <a
                        href={site.doiHref}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="transition-colors duration-fast hover:text-fg"
                      >
                        {site.doi}
                      </a>
                    )}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-line pt-6 text-xs text-fg-subtle sm:flex-row sm:items-center sm:justify-between">
          {disclaimer === undefined ? <span /> : <p>{disclaimer}</p>}
          <div className="flex flex-wrap items-center gap-4">
            <OnboardingTrigger />
            <p className="label-num">
              {t['footer.updatedAt']}{' '}
              <time dateTime={site.updatedAt}>{site.updatedAt}</time>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
SiteFooter.displayName = 'SiteFooter';
