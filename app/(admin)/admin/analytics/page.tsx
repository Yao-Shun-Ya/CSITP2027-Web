import type { Metadata } from 'next';
import { getServerDictionary } from '@/lib/i18n/server';
import { AnalyticsBoard } from './_components/AnalyticsBoard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '数据看板',
  robots: { index: false, follow: false },
};

const DEFAULT_RANGE_DAYS = 30;

function isoDate(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export default async function AdminAnalyticsPage(): Promise<React.ReactElement> {
  const t = await getServerDictionary();

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl font-bold text-fg">{t['admin.analytics.title']}</h1>
        <p className="text-sm text-fg-muted">访问量、来源、地区、设备与内容热度。</p>
      </header>

      <AnalyticsBoard
        initialFrom={isoDate(DEFAULT_RANGE_DAYS)}
        initialTo={isoDate(0)}
        labels={{
          range: t['admin.analytics.range'],
          export: t['admin.analytics.export'],
          pageviews: t['admin.analytics.pageviews'],
          downloads: t['admin.analytics.downloads'],
          verify: t['admin.analytics.verify'],
          outbound: t['admin.analytics.outbound'],
          device: t['admin.analytics.device'],
          country: t['admin.analytics.country'],
          empty: t['admin.analytics.empty'],
          failed: t['common.error'],
          from: '开始日期',
          to: '结束日期',
        }}
      />
    </div>
  );
}
