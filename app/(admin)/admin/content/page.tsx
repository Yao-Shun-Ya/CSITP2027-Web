import type { Metadata } from 'next';
import { getDb } from '@/lib/server/db';
import { listContents, listRevisions } from '@/lib/server/repositories/content';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import type { Content, ContentRevision } from '@/lib/shared/types';
import { ContentManager } from './_components/ContentManager';
import { DbUnavailableNotice } from '../_components/DbUnavailableNotice';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '内容管理',
  robots: { index: false, follow: false },
};

const PAGE_LIMIT = 100;

interface CopyEntry {
  zh: string;
  en: string;
}

const COPY = {
  subtitle: {
    zh: '内容来自数据库。前台由 content/ 下的 JSON 与 MDX 文件驱动；此处发布或归档只改数据库记录，不会出现在前台，重新构建也不会——两条数据源目前没有打通。',
    en: 'This list comes from the database. The public site is driven by JSON and MDX files under content/. Publishing or archiving here only changes the database record: it never reaches the public site, and a rebuild will not change that — the two sources are not bridged yet.',
  },
  listHeading: { zh: '内容清单', en: 'Content list' },
  countLabel: { zh: '共 {count} 条', en: '{count} entries' },
  emptyDescription: {
    zh: '内容由后台写入后在这里管理。',
    en: 'Content appears here once it is written through the admin.',
  },
  dbTitle: { zh: '数据库不可用', en: 'Database unavailable' },
  dbDescription: {
    zh: '数据库尚未初始化或当前不可读，因此这里无法列出内容。这不等于「没有内容」，请先跑迁移或检查连接。',
    en: 'The database is not initialised or not readable, so content cannot be listed. This does not mean there is none — run the migrations or check the connection.',
  },
} satisfies Record<string, CopyEntry>;

interface ContentData {
  available: boolean;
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

    return { available: true, contents, revisions };
  } catch {
    return { available: false, contents: [], revisions: {} };
  }
}

export default async function AdminContentPage(): Promise<React.ReactElement> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const { available, contents, revisions } = readContents();
  const text = (entry: CopyEntry): string => entry[locale];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl font-bold text-fg">{t['admin.content.title']}</h1>
        <p className="text-sm text-fg-muted">{text(COPY.subtitle)}</p>
      </header>

      <section aria-labelledby="admin-content-list" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="admin-content-list" className="font-serif text-xl font-bold text-fg">
            {text(COPY.listHeading)}
          </h2>
          {available ? (
            <span className="label-num text-fg-subtle">
              {text(COPY.countLabel).replace('{count}', String(contents.length))}
            </span>
          ) : null}
        </div>

        {available ? (
          <ContentManager
            contents={contents}
            revisions={revisions}
            labels={{
              empty: t['admin.content.empty'],
              emptyDescription: text(COPY.emptyDescription),
              draft: t['admin.content.status.draft'],
              published: t['admin.content.status.published'],
              archived: t['admin.content.status.archived'],
              publish: t['common.publish'],
              archive: t['common.archive'],
              revisions: t['admin.content.revisions'],
              restore: t['admin.content.restore'],
              failed: t['common.error'],
              all: t['common.all'],

              filterBy: t['admin.filterByStatus'],
            }}
          />
        ) : (
          <DbUnavailableNotice title={text(COPY.dbTitle)} description={text(COPY.dbDescription)} />
        )}
      </section>
    </div>
  );
}
