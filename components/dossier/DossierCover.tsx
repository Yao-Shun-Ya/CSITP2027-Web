import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { FOLIO_COUNT, getFolioByHref, type Folio, type FolioRelation } from '@/lib/folio';
import { Stamp } from './Stamp';

export interface DossierCoverProps {
  folio: Folio;
  /**
   * 卷内的第一节是否已经用本卷标题当标题（并且它会渲染页面的唯一 h1）。
   * 传 true 时封面**完全不渲染标题**——只保留卷号、一句话问题与快速入口。
   * 这是为了避免同一屏出现两个「四个反转」，同时保证整页仍然恰好一个 h1
   * （第一节需要用过 `Section titleAs="h1"` 来承担）。
   */
  titleTakenByFirstSection?: boolean;
  /**
   * 紧凑模式：连「读完你会得到什么 / 适合谁 / 大概需要」也一并省掉，
   * 让正文第一节尽可能进首屏。用于内容密集的卷（研究总览、A/B 线）。
   */
  compact?: boolean;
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
 *
 * 版式取舍（2026-12 重做）：
 * - **高度必须收**。旧版把「卷号 / 大标题 / 问题 / 三条收获 / 三个元信息 / 快速入口」
 *   一字排开，在移动端占满整整一屏，正文一个字都没露出来。现在 ≥lg 才展开元信息，
 *   窄屏把它折进 <details>，首屏一定看得见正文的第一段。
 * - **标题只出现一次**。封面 h1 与第一节 h2 同名是本项目最显眼的版式缺陷，
 *   现由 `titleTakenByFirstSection` 明确分工：要么封面给 h1，要么第一节给。
 * - 分母统一用 FOLIO_COUNT（12），与全站「12 卷」的文案一致；
 *   旧版用 FOLIO_COUNT - 1 显示 "/ 11"，与文案自相矛盾。
 */
export async function DossierCover({
  folio,
  titleTakenByFirstSection = false,
  compact = false,
  className,
}: DossierCoverProps): Promise<ReactNode> {
  const [locale, t] = await Promise.all([getLocale(), getServerDictionary()]);
  const total = String(FOLIO_COUNT);

  return (
    <header className={cn('flex flex-col gap-5 border-b border-line pb-7', className)}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="label-num text-fg-subtle">
          {t['folio.volume']} {folio.no} / {total}
        </span>
        <span aria-hidden="true" className="h-px w-8 bg-rule" />
        <Stamp label={t['folio.independent']} tone="info" />
      </div>

      <div className="flex flex-col gap-3">
        {titleTakenByFirstSection ? null : (
          <h1 className="font-serif text-4xl leading-[1.25] font-bold text-fg">{folio.title[locale]}</h1>
        )}
        <p className="flex flex-col gap-1">
          <span className="eyebrow text-fg-subtle">{t['folio.question']}</span>
          <span className="max-w-3xl text-lg leading-relaxed text-fg">{folio.question[locale]}</span>
        </p>
      </div>

      {compact ? null : (
        <>
          {/* ≥lg：收获 / 适合谁 / 时长 三栏并排，一行读完；窄屏：折进 details，省下一屏 */}
          <div className="hidden gap-6 lg:grid lg:grid-cols-12">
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
              <MetaRow term={t['folio.audience']} value={folio.audience[locale]} />
              <MetaRow term={t['folio.duration']} value={folio.minutes[locale]} />
              <div className="flex flex-col gap-1">
                <dt className="eyebrow text-fg-subtle">{t['folio.related']}</dt>
                <dd className="flex flex-wrap gap-2">
                  <RelatedLinks folio={folio} locale={locale} t={t} />
                </dd>
              </div>
            </dl>
          </div>

          <details className="group lg:hidden">
            <summary className="eyebrow inline-flex min-h-6 cursor-pointer list-none items-center gap-2 py-1 text-fg-subtle marker:content-none [@media(pointer:coarse)]:min-h-11 [&::-webkit-details-marker]:hidden">
              <span className="h-px w-3 bg-rule" aria-hidden="true" />
              {t['folio.gains']} · {t['folio.audience']} · {t['folio.duration']}
            </summary>
            <div className="mt-3 flex flex-col gap-3">
              <ul className="flex flex-col gap-1.5">
                {folio.gains[locale].map((gain) => (
                  <li key={gain} className="flex items-start gap-2 text-sm leading-relaxed text-fg-muted">
                    <span aria-hidden="true" className="mt-2 h-px w-3 shrink-0 bg-rule" />
                    {gain}
                  </li>
                ))}
              </ul>
              <dl className="flex flex-col gap-3">
                <MetaRow term={t['folio.audience']} value={folio.audience[locale]} />
                <MetaRow term={t['folio.duration']} value={folio.minutes[locale]} />
              </dl>
            </div>
          </details>
        </>
      )}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link
          href={folio.quick.href}
          className="inline-flex items-center gap-2 text-sm font-medium text-brand transition-colors duration-fast hover:text-fg"
        >
          <span className="eyebrow text-fg-subtle">{t['folio.quick']}</span>
          <span>{folio.quick.label[locale]}</span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
        {compact ? null : (
          <div className="flex flex-wrap items-center gap-2 lg:hidden">
            <span className="eyebrow text-fg-subtle">{t['folio.related']}</span>
            <RelatedLinks folio={folio} locale={locale} t={t} />
          </div>
        )}
      </div>
    </header>
  );
}
DossierCover.displayName = 'DossierCover';

function MetaRow({ term, value }: { term: string; value: string }): ReactNode {
  return (
    <div className="flex flex-col gap-1">
      <dt className="eyebrow text-fg-subtle">{term}</dt>
      <dd className="text-sm text-fg-muted">{value}</dd>
    </div>
  );
}

function RelatedLinks({
  folio,
  locale,
  t,
}: {
  folio: Folio;
  locale: 'zh' | 'en';
  t: Awaited<ReturnType<typeof getServerDictionary>>;
}): ReactNode {
  return (
    <>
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
    </>
  );
}
