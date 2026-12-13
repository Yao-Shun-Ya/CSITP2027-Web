import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { FOLIO_COUNT, getFolioByHref, type Folio, type FolioRelation } from '@/lib/folio';
import { Stamp } from './Stamp';

export interface DossierCoverProps {
  folio: Folio;
  className?: string;
}

const RELATION_KEY: Record<FolioRelation, 'relation.evidence' | 'relation.same-source' | 'relation.parallel' | 'relation.next'> = {
  evidence: 'relation.evidence',
  'same-source': 'relation.same-source',
  parallel: 'relation.parallel',
  next: 'relation.next',
};

/**
 * 卷宗封面：每一卷的入口说明。
 *
 * 它要回答四件事：这一卷回答什么、读完得到什么、适合谁、和别的卷是什么关系。
 * 最后一条最重要——「本卷自成一份」必须写在封面上，读者才不会以为页面是连着读的。
 */
export async function DossierCover({ folio, className }: DossierCoverProps): Promise<ReactNode> {
  const [locale, t] = await Promise.all([getLocale(), getServerDictionary()]);

  return (
    <header className={cn('flex flex-col gap-6 border-b border-line pb-8', className)}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="label-num text-fg-subtle">
          {t['folio.volume']} {folio.no} / {String(FOLIO_COUNT - 1)}
        </span>
        <span aria-hidden="true" className="h-px w-8 bg-rule" />
        <Stamp label={t['folio.independent']} tone="info" />
      </div>

      <div className="flex flex-col gap-3">
        <h1 className="font-serif text-4xl leading-[1.25] font-bold text-fg">{folio.title[locale]}</h1>
        <p className="flex flex-col gap-1">
          <span className="eyebrow text-fg-subtle">{t['folio.question']}</span>
          <span className="max-w-3xl text-lg leading-relaxed text-fg">{folio.question[locale]}</span>
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-2 lg:col-span-7">
          <p className="eyebrow text-fg-subtle">{t['folio.gains']}</p>
          <ul className="flex flex-col gap-1.5">
            {folio.gains[locale].map((gain) => (
              <li key={gain} className="flex items-start gap-2 text-sm leading-relaxed text-fg-muted">
                <span aria-hidden="true" className="mt-2 h-px w-3 shrink-0 bg-rule" />
                {gain}
              </li>
            ))}
          </ul>
        </div>

        <dl className="flex flex-col gap-3 lg:col-span-5">
          <div className="flex flex-col gap-1">
            <dt className="eyebrow text-fg-subtle">{t['folio.audience']}</dt>
            <dd className="text-sm text-fg-muted">{folio.audience[locale]}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="eyebrow text-fg-subtle">{t['folio.duration']}</dt>
            <dd className="text-sm text-fg-muted">{folio.minutes[locale]}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="eyebrow text-fg-subtle">{t['folio.related']}</dt>
            <dd className="flex flex-wrap gap-2">
              {folio.related.map((link) => {
                const target = getFolioByHref(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-line px-2 py-1 text-xs text-fg-muted transition-colors duration-fast hover:border-line-strong hover:text-fg"
                  >
                    <span className="eyebrow text-fg-subtle">{t[RELATION_KEY[link.relation]]}</span>
                    <span>{target === undefined ? link.href : target.title[locale]}</span>
                  </Link>
                );
              })}
            </dd>
          </div>
        </dl>
      </div>

      <div>
        <Link
          href={folio.quick.href}
          className="inline-flex items-center gap-2 text-sm font-medium text-brand transition-colors duration-fast hover:text-fg"
        >
          <span className="eyebrow text-fg-subtle">{t['folio.quick']}</span>
          <span>{folio.quick.label[locale]}</span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}
DossierCover.displayName = 'DossierCover';
