import type { Metadata } from 'next';
import { getDb } from '@/lib/server/db';
import { listGuestbook } from '@/lib/server/repositories/guestbook';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import type { GuestbookListItem } from '@/lib/shared/types';
import { FeedbackModerator } from './_components/FeedbackModerator';
import { DbUnavailableNotice } from '../_components/DbUnavailableNotice';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '留言审核',
  robots: { index: false, follow: false },
};

const PAGE_LIMIT = 100;

interface CopyEntry {
  zh: string;
  en: string;
}

const COPY = {
  subtitle: {
    zh: '新留言默认待审核；通过后才会显示在公开留言墙。',
    en: 'New messages are pending by default; only approved entries appear on the public wall.',
  },
  queueHeading: { zh: '审核队列', en: 'Moderation queue' },
  countLabel: { zh: '共 {count} 条', en: '{count} entries' },
  emptyDescription: {
    zh: '访客提交留言后会出现在这里，默认等待审核。',
    en: 'Entries appear here once visitors submit them, pending review by default.',
  },
  actionsLabel: { zh: '对这条留言的操作', en: 'Actions for this entry' },
  spam: { zh: '垃圾', en: 'Spam' },
  cancel: { zh: '取消', en: 'Cancel' },
  dbTitle: { zh: '数据库不可用', en: 'Database unavailable' },
  dbDescription: {
    zh: '数据库尚未初始化或当前不可读，因此无法列出待审核留言。请先跑迁移或检查连接，再回来审核。',
    en: 'The database is not initialised or not readable, so pending messages cannot be listed. Run the migrations or check the connection, then come back.',
  },
} satisfies Record<string, CopyEntry>;

interface FeedbackData {
  available: boolean;
  entries: GuestbookListItem[];
}

function readEntries(): FeedbackData {
  try {
    return { available: true, entries: listGuestbook({ limit: PAGE_LIMIT }, getDb()).items };
  } catch {
    return { available: false, entries: [] };
  }
}

export default async function AdminFeedbackPage(): Promise<React.ReactElement> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const { available, entries } = readEntries();
  const text = (entry: CopyEntry): string => entry[locale];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl font-bold text-fg">{t['admin.feedback.title']}</h1>
        <p className="text-sm text-fg-muted">{text(COPY.subtitle)}</p>
      </header>

      <section aria-labelledby="admin-feedback-queue" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="admin-feedback-queue" className="font-serif text-xl font-bold text-fg">
            {text(COPY.queueHeading)}
          </h2>
          {available ? (
            <span className="label-num text-fg-subtle">
              {text(COPY.countLabel).replace('{count}', String(entries.length))}
            </span>
          ) : null}
        </div>

        {available ? (
          <FeedbackModerator
            entries={entries}
            labels={{
              empty: t['admin.feedback.empty'],
              emptyDescription: text(COPY.emptyDescription),
              actionsLabel: text(COPY.actionsLabel),
              all: t['common.all'],

              filterBy: t['admin.filterByStatus'],
              cancel: text(COPY.cancel),
              approve: t['admin.feedback.approve'],
              reject: t['admin.feedback.reject'],
              markRead: t['admin.feedback.markRead'],
              markUnread: t['admin.feedback.markUnread'],
              delete: t['admin.feedback.delete'],
              confirmDelete: t['admin.feedback.confirmDelete'],
              failed: t['common.error'],
              pending: t['guestbook.status.pending'],
              approved: t['guestbook.status.approved'],
              rejected: t['guestbook.status.rejected'],
              spam: text(COPY.spam),
              read: t['guestbook.read'],
              unread: t['guestbook.unread'],
            }}
          />
        ) : (
          <DbUnavailableNotice title={text(COPY.dbTitle)} description={text(COPY.dbDescription)} />
        )}
      </section>
    </div>
  );
}
