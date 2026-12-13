import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getDb } from '@/lib/server/db';
import { listContents } from '@/lib/server/repositories/content';
import { countActive } from '@/lib/server/repositories/presence';
import { listGuestbook } from '@/lib/server/repositories/guestbook';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { StatGrid } from '@/app/(site)/_components/StatGrid';
import { DbUnavailableNotice } from './_components/DbUnavailableNotice';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '总览',
  robots: { index: false, follow: false },
};


interface CopyEntry {
  zh: string;
  en: string;
}

const COPY = {
  subtitle: { zh: '内容、留言与访问状态一览。', en: 'Content, messages and traffic at a glance.' },
  numbersHeading: { zh: '关键数字', en: 'Key numbers' },
  numbersNote: {
    zh: '来自本地数据库的实时计数，不是缓存快照。',
    en: 'Live counts from the local database, not a cached snapshot.',
  },
  shortcutsHeading: { zh: '快捷入口', en: 'Shortcuts' },
  contentDesc: { zh: '发布、归档与版本回溯。', en: 'Publish, archive and roll back revisions.' },
  feedbackDesc: { zh: '审核、标记已读与删除。', en: 'Approve, mark as read and delete.' },
  analyticsDesc: { zh: '访问量、来源、地区与内容热度。', en: 'Views, referrers, regions and content heat.' },
  enter: { zh: '进入', en: 'Open' },
  onlineBadge: { zh: '在线 {count}', en: '{count} online' },
  dbTitle: { zh: '数据库不可用', en: 'Database unavailable' },
  dbDescription: {
    zh: '数据库尚未初始化或当前不可读。这一页不会用 0 冒充数据——请先跑迁移或检查数据库连接，再回来看。',
    en: 'The database is not initialised or not readable right now. This page will not pass zeros off as data — run the migrations or check the connection, then come back.',
  },
} satisfies Record<string, CopyEntry>;

interface DashboardData {
  available: boolean;
  published: number;
  drafts: number;
  pending: number;
  unread: number;
  online: number;
}

/** 数据库未初始化时不能让后台整页 500：总览页本身就是"状态面"。 */
function readDashboard(): DashboardData {
  try {
    const database = getDb();
    const published = listContents({ status: 'published', limit: 1 }, database).total;
    const drafts = listContents({ status: 'draft', limit: 1 }, database).total;
    const pending = listGuestbook({ status: 'pending', limit: 1 }, database).total;
    const unread = listGuestbook({ limit: 100 }, database).items.filter((entry) => !entry.isRead).length;

    return { available: true, published, drafts, pending, unread, online: countActive(undefined, database) };
  } catch {
    return { available: false, published: 0, drafts: 0, pending: 0, unread: 0, online: 0 };
  }
}

export default async function AdminDashboardPage(): Promise<React.ReactElement> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const data = readDashboard();
  const text = (entry: CopyEntry): string => entry[locale];

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl font-bold text-fg">{t['admin.nav.dashboard']}</h1>
        <p className="text-sm text-fg-muted">{text(COPY.subtitle)}</p>
      </header>

      <section aria-labelledby="admin-numbers" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="admin-numbers" className="font-serif text-xl font-bold text-fg">
            {text(COPY.numbersHeading)}
          </h2>
          <p className="text-xs text-fg-subtle">{text(COPY.numbersNote)}</p>
        </div>

        {data.available ? (
          <StatGrid
            cols={4}
            items={[
              { label: t['admin.content.status.published'], value: String(data.published), tone: 'ok' },
              { label: t['admin.content.status.draft'], value: String(data.drafts), tone: 'warn' },
              { label: t['guestbook.status.pending'], value: String(data.pending), tone: 'accent' },
              { label: t['guestbook.unread'], value: String(data.unread), tone: 'brand' },
            ]}
          />
        ) : (
          <DbUnavailableNotice title={text(COPY.dbTitle)} description={text(COPY.dbDescription)} />
        )}
      </section>

      <section aria-labelledby="admin-shortcuts" className="flex flex-col gap-4">
        <h2 id="admin-shortcuts" className="font-serif text-xl font-bold text-fg">
          {text(COPY.shortcutsHeading)}
        </h2>

        <div className="grid gap-6 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t['admin.nav.content']}</CardTitle>
              <CardDescription>{text(COPY.contentDesc)}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="secondary" size="sm">
                <Link href="/admin/content">
                  {text(COPY.enter)}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">{t['admin.nav.feedback']}</CardTitle>
                {data.available && data.pending > 0 ? <Badge variant="warn">{data.pending}</Badge> : null}
              </div>
              <CardDescription>{text(COPY.feedbackDesc)}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="secondary" size="sm">
                <Link href="/admin/feedback">
                  {text(COPY.enter)}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base">{t['admin.nav.analytics']}</CardTitle>
                {data.available ? (
                  <Badge variant="mono">{text(COPY.onlineBadge).replace('{count}', String(data.online))}</Badge>
                ) : null}
              </div>
              <CardDescription>{text(COPY.analyticsDesc)}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild variant="secondary" size="sm">
                <Link href="/admin/analytics">
                  {text(COPY.enter)}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
