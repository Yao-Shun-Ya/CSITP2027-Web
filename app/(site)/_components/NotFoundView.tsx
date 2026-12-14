'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/layout/Container';
import { useI18n } from '@/lib/i18n/provider';
import { FOLIO_COUNT, getFolios } from '@/lib/folio';
import { SectionDivider } from '@/app/(site)/_components/SectionDivider';
import { SiteSearch, type SiteSearchItem } from '@/app/(site)/_components/SiteSearch';

interface CopyEntry {
  zh: string;
  en: string;
}

const COPY = {
  organization: {
    zh: '这个站按 {volumes} 卷组织：每一卷只回答一个问题，彼此独立，不是连续长文。你点的地址可能属于某一卷的子页——按卷名或「你想问什么」来找最快。',
    en: 'This site is organised as {volumes} independent volumes, each answering one question. The address you tried may be a subpage of one volume — the fastest way back is to search by volume name or by the question you have.',
  },
  mapCta: { zh: '打开全站地图', en: 'Open the site map' },
  searchTitle: { zh: '按卷名或问题找', en: 'Find by volume name or question' },
  searchLabel: { zh: '站内检索卷宗', en: 'Search volumes' },
  searchPlaceholder: { zh: '例如：分母 / 图表 / 验证', en: 'e.g. denominator, figures, verify' },
  searchEmpty: { zh: '没有匹配的卷。回到首页可以看到完整总目。', en: 'No matching volume. The home page lists the full index.' },
  resultCount: { zh: '{count} 条匹配', en: '{count} matches' },
  suggestionsLabel: { zh: '常被找的三卷', en: 'Three volumes readers look for' },
} satisfies Record<string, CopyEntry>;

const SUGGESTION_HREFS = ['/research', '/figures', '/compliance'] as const;

function fill(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replace(`{${key}}`, String(value)),
    template,
  );
}

/**
 * 404 的内容层。
 *
 * 它必须回答三个问题，否则读者只会按后退键：
 * 1. 出了什么事（链接不在了 / 地址写错了）；
 * 2. 这个站是怎么组织的（按卷，不是线性长文）——给一个心智模型；
 * 3. 现在能去哪（回首页 / 全站地图 / 按卷名搜索）。
 *
 * 放在 client 组件里是因为要读语言上下文（useI18n）并做纯前端检索；
 * 404 没有 SEO 价值，不需要为它解析服务端语言。
 */
export function NotFoundView(): ReactNode {
  const { locale, t } = useI18n();
  const text = (entry: CopyEntry): string => entry[locale];

  const folios = getFolios();
  const items: SiteSearchItem[] = [
    ...folios.map((folio) => ({
      no: folio.no,
      href: folio.href,
      title: folio.title[locale],
      detail: folio.question[locale],
    })),
    {
      no: '01-A',
      href: '/research/a-line',
      title: t('research.lineA.title'),
      detail: t('research.lineA.desc'),
    },
    {
      no: '01-B',
      href: '/research/b-line',
      title: t('research.lineB.title'),
      detail: t('research.lineB.desc'),
    },
  ];

  const suggestions = SUGGESTION_HREFS.map((href) => folios.find((folio) => folio.href === href)).filter(
    (folio): folio is NonNullable<typeof folio> => folio !== undefined,
  );

  return (
    <main id="main-content" className="flex min-h-dvh items-center py-24">
      <Container size="sm">
        <div className="surface-card flex flex-col gap-7 p-8">
          <div className="flex flex-col gap-2">
            <p className="label-num text-brand">404</p>
            <h1 className="font-serif text-2xl font-bold text-fg sm:text-3xl">{t('error.notFound.title')}</h1>
            <p className="text-sm leading-relaxed text-fg-muted">{t('error.notFound.subtitle')}</p>
            <p className="text-sm leading-relaxed text-fg-muted">
              {fill(text(COPY.organization), { volumes: FOLIO_COUNT })}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button asChild>
              <Link href="/">{t('error.notFound.backHome')}</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/#index">{text(COPY.mapCta)}</Link>
            </Button>
          </div>

          <SectionDivider />

          <div className="flex flex-col gap-3">
            <p className="eyebrow text-fg-subtle">{text(COPY.searchTitle)}</p>
            <SiteSearch
              items={items}
              labels={{
                label: text(COPY.searchLabel),
                placeholder: text(COPY.searchPlaceholder),
                empty: text(COPY.searchEmpty),
                resultCount: text(COPY.resultCount),
              }}
            />
          </div>

          <div className="flex flex-col gap-2 border-t border-line pt-5">
            <p className="eyebrow text-fg-subtle">{text(COPY.suggestionsLabel)}</p>
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {suggestions.map((folio) => (
                <li key={folio.href}>
                  <Link
                    href={folio.href}
                    className="inline-flex items-baseline gap-2 text-sm text-brand underline-offset-4 transition-colors duration-fast hover:text-fg hover:underline"
                  >
                    <span className="label-num text-fg-subtle">{folio.no}</span>
                    {folio.title[locale]}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </main>
  );
}
NotFoundView.displayName = 'NotFoundView';
