'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Download, LoaderCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { BarCompare } from '@/components/viz/BarCompare';
import { DataTable } from '@/components/viz/DataTable';
import type { DataTableColumn } from '@/components/viz/DataTable';
import { getAnalyticsAction, exportAnalyticsCsvAction } from '@/app/actions/admin/analytics';
import type { AnalyticsOverview } from '@/lib/shared/types';

export interface AnalyticsBoardLabels {
  range: string;
  export: string;
  pageviews: string;
  downloads: string;
  verify: string;
  outbound: string;
  device: string;
  country: string;
  empty: string;
  failed: string;
  from: string;
  to: string;
  rangeHint: string;
  loading: string;
  day: string;
  uniques: string;
  dailyTrend: string;
  dailyCaption: string;
  topPaths: string;
  referrers: string;
}

export interface AnalyticsBoardProps {
  initialFrom: string;
  initialTo: string;
  labels: AnalyticsBoardLabels;
}

/** 表头全部来自 labels：这张表会跟着语言切换，不写死中文。 */
function seriesColumns(labels: AnalyticsBoardLabels): DataTableColumn[] {
  return [
    { key: 'day', label: labels.day },
    { key: 'pageviews', label: labels.pageviews, align: 'right' },
    { key: 'uniques', label: labels.uniques, align: 'right' },
    { key: 'downloads', label: labels.downloads, align: 'right' },
  ];
}

export function AnalyticsBoard({ initialFrom, initialTo, labels }: AnalyticsBoardProps): ReactNode {
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    // setState 全部放在 await 之后：effect 体内同步 setState 会触发级联渲染。
    const result = await getAnalyticsAction({ from, to });
    if (result.ok) {
      setOverview(result.data);
      setError(null);
    } else {
      setOverview(null);
      setError(result.error.message);
    }

    setLoading(false);
  }, [from, to]);

  useEffect(() => {
    let active = true;

    void (async (): Promise<void> => {
      await load();
      if (!active) {
        return;
      }
    })();

    return () => {
      active = false;
    };
  }, [load]);

  const handleExport = async (): Promise<void> => {
    const result = await exportAnalyticsCsvAction({ from, to });
    if (!result.ok) {
      setError(result.error.message);
      return;
    }

    const blob = new Blob([result.data.csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = result.data.filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const totals = overview?.totals;

  return (
    <div className="flex flex-col gap-8" aria-busy={loading}>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{labels.range}</CardTitle>
          <CardDescription>最多查询 366 天。</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="analytics-from">{labels.from}</Label>
            <Input
              id="analytics-from"
              type="date"
              value={from}
              aria-describedby="analytics-range-hint"
              onChange={(event) => {
                setLoading(true);
                setFrom(event.currentTarget.value);
              }}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="analytics-to">{labels.to}</Label>
            <Input
              id="analytics-to"
              type="date"
              value={to}
              aria-describedby="analytics-range-hint"
              onChange={(event) => {
                setLoading(true);
                setTo(event.currentTarget.value);
              }}
            />
          </div>
          <Button type="button" variant="secondary" onClick={() => { void handleExport(); }} disabled={loading}>
            <Download className="size-4" aria-hidden="true" />
            {labels.export}
          </Button>
          <p id="analytics-range-hint" className="text-xs text-fg-subtle">
            {labels.rangeHint}
          </p>
          {loading ? (
            <>
              <LoaderCircle className="size-4 animate-spin text-fg-subtle" aria-hidden="true" />
              <span className="sr-only" role="status">
                {labels.loading}
              </span>
            </>
          ) : null}
        </CardContent>
      </Card>

      <p role="alert" className="text-sm text-danger">
        {error ?? ''}
      </p>

      {totals === undefined ? null : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader>
              <CardDescription>{labels.pageviews}</CardDescription>
              <p className="label-num text-3xl font-bold text-fg">{totals.pageviews}</p>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>{labels.uniques}</CardDescription>
              <p className="label-num text-3xl font-bold text-fg">{totals.uniques}</p>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>{labels.downloads}</CardDescription>
              <p className="label-num text-3xl font-bold text-fg">{totals.downloads}</p>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardDescription>{labels.verify}</CardDescription>
              <p className="label-num text-3xl font-bold text-fg">{totals.verifies}</p>
            </CardHeader>
          </Card>
        </div>
      )}

      {overview === null ? null : overview.series.length === 0 ? (
        <p className="text-sm text-fg-muted">{labels.empty}</p>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{labels.dailyTrend}</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable
                columns={seriesColumns(labels)}
                rows={overview.series.map((row) => ({ ...row }))}
                caption={labels.dailyCaption}
                maxHeight="24rem"
              />
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{labels.topPaths}</CardTitle>
              </CardHeader>
              <CardContent>
                <BarCompare
                  data={overview.topPaths.map((entry) => ({ label: entry.path, value: entry.views, tone: 'brand' as const }))}
                  ariaLabel={labels.topPaths}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">{labels.referrers}</CardTitle>
              </CardHeader>
              <CardContent>
                <BarCompare
                  data={overview.topReferrers.map((entry) => ({
                    label: entry.referrer,
                    value: entry.count,
                    tone: 'accent' as const,
                  }))}
                  ariaLabel={labels.referrers}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">{labels.country}</CardTitle>
              </CardHeader>
              <CardContent>
                <BarCompare
                  data={overview.countries.map((entry) => ({ label: entry.country, value: entry.count, tone: 'ok' as const }))}
                  ariaLabel={labels.country}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">{labels.device}</CardTitle>
              </CardHeader>
              <CardContent>
                <BarCompare
                  data={overview.devices.map((entry) => ({ label: entry.device, value: entry.count, tone: 'warn' as const }))}
                  ariaLabel={labels.device}
                />
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <p className="flex items-center gap-2 text-xs text-fg-subtle">
        <Badge variant="outline">口径</Badge>
        只统计同源 GET 页面访问与下载；IP 只存 SHA-256 哈希，不落明文。
      </p>
    </div>
  );
}
AnalyticsBoard.displayName = 'AnalyticsBoard';
