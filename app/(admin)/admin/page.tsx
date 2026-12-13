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
import { getServerDictionary } from '@/lib/i18n/server';
import { StatGrid } from '@/app/(site)/_components/StatGrid';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '总览',
  robots: { index: false, follow: false },
};

interface DashboardData {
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

    return { published, drafts, pending, unread, online: countActive(undefined, database) };
  } catch {
    return { published: 0, drafts: 0, pending: 0, unread: 0, online: 0 };
  }
}

export default async function AdminDashboardPage(): Promise<React.ReactElement> {
  const t = await getServerDictionary();
  const data = readDashboard();

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl font-bold text-fg">{t['admin.nav.dashboard']}</h1>
        <p className="text-sm text-fg-muted">内容、留言与访问状态一览。</p>
      </header>

      <StatGrid
        cols={4}
        items={[
          { label: t['admin.content.status.published'], value: String(data.published), tone: 'ok' },
          { label: t['admin.content.status.draft'], value: String(data.drafts), tone: 'warn' },
          { label: t['guestbook.status.pending'], value: String(data.pending), tone: 'accent' },
          { label: t['guestbook.unread'], value: String(data.unread), tone: 'brand' },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t['admin.nav.content']}</CardTitle>
            <CardDescription>发布、归档与版本回溯。</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="secondary" size="sm">
              <Link href="/admin/content">
                进入
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CardTitle className="text-base">{t['admin.nav.feedback']}</CardTitle>
              {data.pending > 0 ? <Badge variant="warn">{data.pending}</Badge> : null}
            </div>
            <CardDescription>审核、标记已读与删除。</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="secondary" size="sm">
              <Link href="/admin/feedback">
                进入
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CardTitle className="text-base">{t['admin.nav.analytics']}</CardTitle>
              <Badge variant="mono">在线 {data.online}</Badge>
            </div>
            <CardDescription>访问量、来源、地区与内容热度。</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="secondary" size="sm">
              <Link href="/admin/analytics">
                进入
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
