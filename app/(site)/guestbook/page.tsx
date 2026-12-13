import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { Section } from '@/components/layout/Section';
import { getServerDictionary } from '@/lib/i18n/server';
import type { GuestbookListItem, ReactionSummary } from '@/lib/shared/types';
import { GuestbookForm } from './_components/GuestbookForm';
import { GuestbookWall } from './_components/GuestbookWall';
import { DossierCover, FolioLayout, Marginalia, MarginalNote } from '@/components/dossier';
import { getFolioByHref } from '@/lib/folio';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 12;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerDictionary();
  const title = t['guestbook.title'];
  const description = t['guestbook.subtitle'];

  return {
    title,
    description,
    alternates: { canonical: '/guestbook' },
    openGraph: {
      title,
      description,
      url: '/guestbook',
      images: [`/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}&kicker=Guestbook`],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

interface PageProps {
  searchParams: Promise<{ sort?: string; page?: string }>;
}

interface WallData {
  entries: GuestbookListItem[];
  reactionMap: Record<number, ReactionSummary>;
  total: number;
}

/**
 * 数据库未初始化时不能整页 500：留言墙的语义是"有则展示，无则空态"。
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

    return { entries: result.items, reactionMap, total: result.total };
  } catch {
    return { entries: [], reactionMap: {}, total: 0 };
  }
}

export default async function GuestbookPage({ searchParams }: PageProps): Promise<React.ReactElement> {
  const [params, t] = await Promise.all([searchParams, getServerDictionary()]);
  const sort = params.sort === 'top' ? 'top' : 'new';
  const rawPage = Number.parseInt(params.page ?? '1', 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const wall = await readWall(sort, page);

  const folio = getFolioByHref('/guestbook');
  const toc = [
    { id: 's1', label: t['guestbook.title'] },
    { id: 's2', label: t['guestbook.list.title'] },
  ];

  const aside = (
    <Marginalia title="边注">
      <MarginalNote term="独立性">本卷自成一份，不依赖其他卷。</MarginalNote>
      <MarginalNote term="要点">留言先进入待审核队列，通过后才公开。</MarginalNote>
      <MarginalNote term="口径">页面上的数字全部经 <code className="label-num">lib/claims</code> 输出，并带出处。</MarginalNote>
    </Marginalia>
  );

  return (
      <FolioLayout aside={aside} toc={toc} folioNo={folio?.no}>
        <div className="flex flex-col gap-2 pt-8">
          <Breadcrumbs items={[{ label: t['nav.home'], href: '/' }, { label: t['guestbook.title'] }]} />
          {folio === undefined ? null : <DossierCover folio={folio} />}
        </div>

        <Section index="01" id="s1" eyebrow={t['nav.guestbook']} title={t['guestbook.title']} description={t['guestbook.subtitle']}>
          <GuestbookForm
            labels={{
              title: t['guestbook.form.submit'],
              description: t['guestbook.form.hint'],
              name: t['guestbook.form.name'],
              affiliation: t['guestbook.form.affiliation'],
              message: t['guestbook.form.message'],
              submit: t['guestbook.form.submit'],
              submitting: t['guestbook.form.submitting'],
              namePlaceholder: t['guestbook.form.namePlaceholder'],
              affiliationPlaceholder: t['guestbook.form.affiliationPlaceholder'],
              messagePlaceholder: t['guestbook.form.messagePlaceholder'],
              required: t['common.required'],
              optional: t['common.optional'],
            }}
          />
        </Section>

        <Section index="02" id="s2" eyebrow={t['guestbook.list.title']} title={t['guestbook.list.title']} description={t['guestbook.form.hint']}>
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
              empty: t['guestbook.list.empty'],
              emptyDescription: t['guestbook.form.hint'],
              prev: t['common.prev'],
              next: t['common.next'],
              page: t['common.page'],
              failed: t['guestbook.form.error.generic'],
            }}
          />
        </Section>
    </FolioLayout>
  );
}
