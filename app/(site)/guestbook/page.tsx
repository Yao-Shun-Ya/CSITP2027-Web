import type { Metadata } from 'next';
import type { ReactElement } from 'react';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { OG_LOCALE, OG_SITE_NAME, ogImagePath } from '@/lib/seo/site-url';
import type { GuestbookListItem, ReactionSummary } from '@/lib/shared/types';
import { GuestbookForm } from './_components/GuestbookForm';
import { GuestbookWall } from './_components/GuestbookWall';
import { DossierCover } from '@/components/dossier/DossierCover';
import { FolioLayout } from '@/components/dossier/FolioLayout';
import { Marginalia, MarginalNote } from '@/components/dossier/Marginalia';
import { getFolioByHref } from '@/lib/folio';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 12;

interface CopyEntry {
  zh: string;
  en: string;
}

interface CopyStepsEntry {
  zh: readonly string[];
  en: readonly string[];
}

/**
 * 页面内的新增文案（中英双份）。
 * 只在本页使用、不需要复用的文案就近放在这里，避免为一个词去改共享的 messages/*.json；
 * 需要跨页复用的文案由负责人统一收进 messages/。
 * `{count}` `{max}` `{remaining}` 是留给组件填数的占位符，页面本身不写死数字。
 */
const COPY = {
  formTitle: { zh: '留言回执', en: 'Message slip' },
  writeTitle: { zh: '写一条留言', en: 'Write a message' },
  writeDescription: {
    zh: '所有留言先进入待审核队列，通过后才会出现在公开留言里。填写称呼与留言即可提交，单位或身份是选填。',
    en: 'Every entry goes into a moderation queue first and only appears publicly once approved. A name and a message are enough; affiliation is optional.',
  },
  listDescription: {
    zh: '这里只显示通过审核的条目。未通过的留言不会消失，只是不公开。',
    en: 'Only approved entries are shown here. Entries that were not approved are kept, just not published.',
  },
  pendingHint: {
    zh: '另有 {count} 条留言正在等待审核，通过后会出现在这里。',
    en: '{count} more entries are waiting for review and will appear here once approved.',
  },
  emptyTitle: { zh: '还没有公开条目', en: 'Nothing published yet' },
  emptyDescription: {
    zh: '这个留言墙的设计是「先审核、后公开」，所以它一开始本来就是空的。第一条通过审核的留言会出现在这里。',
    en: 'This wall is review-before-publish by design, so it starts out empty. The first approved entry will show up here.',
  },
  emptySteps: {
    zh: ['提交留言：只填称呼与留言', '进入待审核队列：不会立即公开', '通过审核：出现在这一面墙上'],
    en: [
      'Submit: a name and a message',
      'Moderation queue: nothing is published immediately',
      'Approved: the entry appears on this wall',
    ],
  },
  stepsLabel: { zh: '留言的公开流程', en: 'How a message becomes public' },
  emptyCta: { zh: '写第一条留言', en: 'Write the first entry' },
  pagination: { zh: '留言分页', en: 'Guestbook pagination' },
  wallEyebrow: { zh: '留言墙', en: 'The wall' },
  tocWrite: { zh: '写一条留言', en: 'Write a message' },
  tocList: { zh: '公开留言', en: 'Public messages' },
  counter: { zh: '{count} / {max} 字符', en: '{count} / {max} characters' },
  counterRemaining: { zh: '还可输入 {remaining} 字符', en: '{remaining} characters left' },
  counterAtLimit: { zh: '已达上限 {max} 字符', en: 'At the {max}-character limit' },
  limitAnnouncement: { zh: '已达字数上限，不能再输入。', en: 'Character limit reached; no more input is accepted.' },
  nameHint: { zh: '必填，最多 {max} 个字符', en: 'Required, up to {max} characters' },
  affiliationHint: { zh: '选填，最多 {max} 个字符', en: 'Optional, up to {max} characters' },
  messageHint: {
    zh: '必填。提交后进入审核队列，通过后才会公开。',
    en: 'Required. Entries go into a moderation queue and are published only after approval.',
  },
  asideTitle: { zh: '边注', en: 'Marginalia' },
  asideIndependenceTerm: { zh: '独立性', en: 'Independence' },
  asideRuleTerm: { zh: '规则', en: 'Rules' },
  asideScopeTerm: { zh: '口径', en: 'Scope' },
  asideIndependence: {
    zh: '本卷自成一份，不依赖其他卷。',
    en: 'This volume stands on its own and does not depend on the others.',
  },
  asideRule: {
    zh: '先审核后公开：通过审核的留言才会出现在这里。',
    en: 'Reviewed before published: only approved entries appear here.',
  },
} satisfies Record<string, CopyEntry | CopyStepsEntry>;

interface PageProps {
  searchParams: Promise<{ sort?: string; page?: string }>;
}

interface WallData {
  entries: GuestbookListItem[];
  reactionMap: Record<number, ReactionSummary>;
  total: number;
  /** 待审核条数；数据库不可用时为 undefined —— 不拿 0 冒充「没有待审核」。 */
  pending?: number;
}

/**
 * 数据库未初始化时不能整页 500：留言墙的语义是"有则展示，无则空态"。
 * 同时把待审核条数一并取出来：空墙时它能让访客看出"站是活的，只是还要审核"。
 */
async function readWall(sort: 'new' | 'top', page: number): Promise<WallData> {
  try {
    const { getReactionSummary, listGuestbook } = await import('@/lib/server/repositories/guestbook');
    const result = listGuestbook({
      status: 'approved',
      sort,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    });

    const ids = result.items.map((entry) => entry.id);
    const reactionMap = ids.length === 0 ? {} : getReactionSummary('guestbook', ids);
    const pending = listGuestbook({ status: 'pending', limit: 1 }).total;

    return { entries: result.items, reactionMap, total: result.total, pending };
  } catch {
    return { entries: [], reactionMap: {}, total: 0 };
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const title = t['guestbook.title'];
  const description = t['guestbook.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/guestbook' },
    openGraph: {
      type: 'website',
      locale: OG_LOCALE[locale],
      siteName: OG_SITE_NAME[locale],
      url: '/guestbook',
      title,
      description,
      images: [ogImagePath({ title, subtitle: description, kicker: 'Guestbook', locale })],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function GuestbookPage({ searchParams }: PageProps): Promise<ReactElement> {
  const [params, t, locale] = await Promise.all([searchParams, getServerDictionary(), getLocale()]);
  const sort = params.sort === 'top' ? 'top' : 'new';
  const rawPage = Number.parseInt(params.page ?? '1', 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const wall = await readWall(sort, page);

  /** 本页内联文案按 locale 取值；共享字典仍走 getServerDictionary。 */
  const text = (entry: CopyEntry): string => entry[locale];
  const steps = (entry: CopyStepsEntry): readonly string[] => entry[locale];

  const folio = getFolioByHref('/guestbook');
  const toc = [
    { id: 'form', label: text(COPY.tocWrite) },
    { id: 'list', label: text(COPY.tocList) },
  ];

  const pendingHint =
    wall.pending === undefined || wall.pending === 0
      ? undefined
      : text(COPY.pendingHint).replace('{count}', String(wall.pending));

  const aside = (
    <Marginalia title={text(COPY.asideTitle)}>
      <MarginalNote term={text(COPY.asideIndependenceTerm)}>{text(COPY.asideIndependence)}</MarginalNote>
      <MarginalNote term={text(COPY.asideRuleTerm)}>{text(COPY.asideRule)}</MarginalNote>
      <MarginalNote term={text(COPY.asideScopeTerm)}>
        {locale === 'zh' ? (
          <>
            关键数字经 <code className="label-num">lib/claims</code> 输出，带口径与禁止用法。
          </>
        ) : (
          <>
            Key numbers are emitted through <code className="label-num">lib/claims</code> with their basis.
          </>
        )}
      </MarginalNote>
    </Marginalia>
  );

  return (
    <FolioLayout aside={aside} toc={toc} folioNo={folio?.no}>
      <div className="flex flex-col gap-2 pt-8">
        <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['guestbook.title'] }]} />
        {folio === undefined ? null : <DossierCover folio={folio} />}
      </div>

      {/*
        标题去重：封面已经是 h1「留言板」，本节改用动作名「写一条留言」，同一屏不再出现两个同名大标题。
        id 用 "form"，与 DossierCover 里 folio.quick.href（#form）对齐，封面上的快速入口才不会落空。
      */}
      <Section
        index="01"
        id="form"
        eyebrow={t['nav.guestbook']}
        title={text(COPY.writeTitle)}
        description={text(COPY.writeDescription)}
      >
        <GuestbookForm
          labels={{
            title: text(COPY.formTitle),
            description: t['guestbook.form.hint'],
            name: t['guestbook.form.name'],
            affiliation: t['guestbook.form.affiliation'],
            message: t['guestbook.form.message'],
            submit: t['guestbook.form.submit'],
            submitting: t['guestbook.form.submitting'],
            namePlaceholder: t['guestbook.form.namePlaceholder'],
            affiliationPlaceholder: t['guestbook.form.affiliationPlaceholder'],
            messagePlaceholder: t['guestbook.form.messagePlaceholder'],
            nameHint: text(COPY.nameHint),
            affiliationHint: text(COPY.affiliationHint),
            messageHint: text(COPY.messageHint),
            success: t['guestbook.form.success'],
            errorRateLimited: t['guestbook.form.error.rateLimited'],
            errorGeneric: t['guestbook.form.error.generic'],
            errorName: t['guestbook.form.error.name'],
            errorAffiliation: t['guestbook.form.error.affiliation'],
            errorMessage: t['guestbook.form.error.message'],
            counter: text(COPY.counter),
            counterRemaining: text(COPY.counterRemaining),
            counterAtLimit: text(COPY.counterAtLimit),
            limitAnnouncement: text(COPY.limitAnnouncement),
          }}
        />
      </Section>

      <Section
        index="02"
        id="list"
        eyebrow={text(COPY.wallEyebrow)}
        title={t['guestbook.list.title']}
        description={text(COPY.listDescription)}
      >
        <GuestbookWall
          entries={wall.entries}
          reactionMap={wall.reactionMap}
          sort={sort}
          page={page}
          pageSize={PAGE_SIZE}
          total={wall.total}
          labels={{
            sortNew: t['guestbook.list.sort.time'],
            sortTop: t['guestbook.list.sort.hot'],
            sortBy: t['guestbook.list.sortBy'],
            empty: text(COPY.emptyTitle),
            emptyDescription: text(COPY.emptyDescription),
            emptySteps: steps(COPY.emptySteps),
            emptyStepsLabel: text(COPY.stepsLabel),
            emptyCta: text(COPY.emptyCta),
            pendingHint,
            prev: t['common.prev'],
            next: t['common.next'],
            page: t['common.page'],
            paginationLabel: text(COPY.pagination),
            failed: t['guestbook.form.error.generic'],
          }}
        />
      </Section>
    </FolioLayout>
  );
}
