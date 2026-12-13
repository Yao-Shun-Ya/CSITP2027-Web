import type { Metadata } from 'next';
import { getLocale, getServerDictionary } from '@/lib/i18n/server';
import { AnalyticsBoard } from './_components/AnalyticsBoard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '数据看板',
  robots: { index: false, follow: false },
};

const DEFAULT_RANGE_DAYS = 30;

interface CopyEntry {
  zh: string;
  en: string;
}

const COPY = {
  subtitle: { zh: '访问量、来源、地区、设备与内容热度。', en: 'Views, referrers, regions, devices and content heat.' },
  boardHeading: { zh: '访问统计', en: 'Traffic report' },
  from: { zh: '开始日期', en: 'Start date' },
  to: { zh: '结束日期', en: 'End date' },
  rangeHint: {
    zh: '开始与结束日期都是闭区间；导出的 CSV 与下面的表格同口径。',
    en: 'The range is inclusive on both ends; the exported CSV uses the same scope as the table below.',
  },
  loading: { zh: '正在加载访问数据', en: 'Loading traffic data' },
  day: { zh: '日期', en: 'Date' },
  uniques: { zh: '独立访客', en: 'Unique visitors' },
  dailyTrend: { zh: '每日趋势', en: 'Daily trend' },
  dailyCaption: { zh: '每日访问明细：日期、浏览、独立访客、下载', en: 'Daily traffic: date, page views, unique visitors, downloads' },
  topPaths: { zh: '热门页面', en: 'Top pages' },
  referrers: { zh: '来源', en: 'Referrers' },
} satisfies Record<string, CopyEntry>;

function isoDate(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export default async function AdminAnalyticsPage(): Promise<React.ReactElement> {
  const [t, locale] = await Promise.all([getServerDictionary(), getLocale()]);
  const text = (entry: CopyEntry): string => entry[locale];

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-serif text-3xl font-bold text-fg">{t['admin.analytics.title']}</h1>
        <p className="text-sm text-fg-muted">{text(COPY.subtitle)}</p>
      </header>

      <section aria-labelledby="admin-analytics-board" className="flex flex-col gap-4">
        <h2 id="admin-analytics-board" className="font-serif text-xl font-bold text-fg">
          {text(COPY.boardHeading)}
        </h2>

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
            from: text(COPY.from),
            to: text(COPY.to),
            rangeHint: text(COPY.rangeHint),
            loading: text(COPY.loading),
            day: text(COPY.day),
            uniques: text(COPY.uniques),
            dailyTrend: text(COPY.dailyTrend),
            dailyCaption: text(COPY.dailyCaption),
            topPaths: text(COPY.topPaths),
            referrers: text(COPY.referrers),
          }}
        />
      </section>
    </div>
  );
}
