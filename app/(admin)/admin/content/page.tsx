import type { Metadata } from 'next';
import { getDb } from '@/lib/server/db';
import { listContents, listRevisions } from '@/lib/server/repositories/content';
import { getServerDictionary } from '@/lib/i18n/server';
import type { Content, ContentRevision } from '@/lib/shared/types';
import { ContentManager } from './_components/ContentManager';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '内容管理',
  robots: { index: false, follow: false },
};

const PAGE_LIMIT = 100;

interface ContentData {
  contents: Content[];
  revisions: Record<number, ContentRevision[]>;
}

function readContents(): ContentData {
  try {
    const database = getDb();
    const contents = listContents({ limit: PAGE_LIMIT }, database).items;
    const revisions: Record<number, ContentRevision[]> = {};

    for (const content of contents) {
      revisions[content.id] = listRevisions(content.id, database);
    }

    return { contents, revisions };
  } catch {
    return { contents: [], revisions: {} };
  }
}

export default async function AdminContentPage(): Promise<React.ReactElement> {
  const t = await getServerDictionary();
  const { contents, revisions } = readContents();

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl font-bold text-fg">{t['admin.content.title']}</h1>
        <p className="text-sm text-fg-muted">
          内容来自数据库；站点上由 MDX 与 JSON 驱动的内容不在此处管理。
        </p>
      </header>

      <ContentManager
        contents={contents}
        revisions={revisions}
        labels={{
          empty: t['admin.content.empty'],
          draft: t['admin.content.status.draft'],
          published: t['admin.content.status.published'],
          archived: t['admin.content.status.archived'],
          publish: t['common.publish'],
          archive: t['common.archive'],
          revisions: t['admin.content.revisions'],
          restore: t['admin.content.restore'],
          failed: t['common.error'],
          all: t['common.all'],
        }}
      />
    </div>
  );
}
