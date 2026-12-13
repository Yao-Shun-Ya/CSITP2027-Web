import type { Metadata } from 'next';
import { getDb } from '@/lib/server/db';
import { listGuestbook } from '@/lib/server/repositories/guestbook';
import { getServerDictionary } from '@/lib/i18n/server';
import type { GuestbookListItem } from '@/lib/shared/types';
import { FeedbackModerator } from './_components/FeedbackModerator';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '留言审核',
  robots: { index: false, follow: false },
};

const PAGE_LIMIT = 100;

function readEntries(): GuestbookListItem[] {
  try {
    return listGuestbook({ limit: PAGE_LIMIT }, getDb()).items;
  } catch {
    return [];
  }
}

export default async function AdminFeedbackPage(): Promise<React.ReactElement> {
  const t = await getServerDictionary();
  const entries = readEntries();

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl font-bold text-fg">{t['admin.feedback.title']}</h1>
        <p className="text-sm text-fg-muted">新留言默认待审核；通过后才会显示在公开留言墙。</p>
      </header>

      <FeedbackModerator
        entries={entries}
        labels={{
          empty: t['admin.feedback.empty'],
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
          spam: '垃圾',
          read: t['guestbook.read'],
          unread: t['guestbook.unread'],
        }}
      />
    </div>
  );
}
