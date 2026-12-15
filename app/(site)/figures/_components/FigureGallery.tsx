'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'motion/react';
import { Search, Table } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { FilterGroup } from '@/components/ui/filter-group';
import { ScrollHint, scrollHintText } from '@/components/ui/scroll-hint';
import { CsvViewerSkeleton } from '@/components/viz/CsvViewerSkeleton';
import { cn } from '@/components/ui/cn';
import { useI18n } from '@/lib/i18n/provider';
import { FigurePlate } from './FigurePlate';
import type { FiguresCopy } from './labels';
import type { FigureGroup, GalleryDataset, GalleryFigure } from './types';

/**
 * CsvViewer 只在用户展开某张派生表时才出现（含 CSV 解析器 + 整张表渲染），
 * 不属于首屏必需代码：用 next/dynamic 拆成独立 chunk，展开时才取。
 * `ssr: false` 它也本来就不在服务端 HTML 里（折叠状态不渲染），不会造成水合差异；
 * loading 复用 CsvViewer 自己 loading 态的那份骨架，高度一致，展开动画结束后不产生 CLS。
 * 注意：必须深 import（`@/components/viz/CsvViewer`），走 barrel 会把整个 viz 套件拖进首屏。
 */
const CsvViewer = dynamic(
  () => import('@/components/viz/CsvViewer').then((module) => module.CsvViewer),
  {
    ssr: false,
    loading: () => <CsvViewerSkeleton />,
  },
);

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export interface FigureGalleryLabels {
  search: string;
  searchPlaceholder: string;
  chartView: string;
  dataView: string;
  count: string;
  empty: string;
  rows: string;
  columns: string;
  source: string;
  open: string;
  collapse: string;
  scope: string;
  copied: string;
  copyFailed: string;
  /** 「按什么筛选」——读屏念给整组筛选器听，不能省。 */
  groupBy: string;
}

export interface FigureGalleryProps {
  figures: GalleryFigure[];
  datasets: GalleryDataset[];
  groups: { value: FigureGroup | 'all'; label: string }[];
  copy: FiguresCopy;
  labels: FigureGalleryLabels;
}

/** 一张派生数据表：折叠时只显示口径摘要，展开才挂载 CsvViewer，避免同时拉 16 个 CSV。 */
function DatasetCard({
  dataset,
  open,
  onToggle,
  copy,
  labels,
}: {
  dataset: GalleryDataset;
  open: boolean;
  onToggle: () => void;
  copy: FiguresCopy;
  labels: FigureGalleryLabels;
}): ReactNode {
  const { locale } = useI18n();
  const summary = copy.rowsCols
    .replace('{rows}', String(dataset.rowCount))
    .replace('{cols}', String(dataset.columns.length));

  return (
    <Card id={`dataset-${dataset.id}`} className="scroll-mt-28">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <CardTitle>{dataset.title}</CardTitle>
            <CardDescription>{dataset.description}</CardDescription>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls={`dataset-table-${dataset.id}`}
          >
            <Table className="size-4" aria-hidden="true" />
            {open ? labels.collapse : labels.open}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
          <Badge variant="mono">
            {labels.rows} {dataset.rowCount}
          </Badge>
          <Badge variant="mono">
            {labels.columns} {dataset.columns.length}
          </Badge>
          <span className="font-mono text-fg-subtle">
            {labels.source} · {dataset.source}
          </span>
        </div>

        <AnimatePresence initial={false}>
          {open ? (
            <motion.div
              key="viewer"
              id={`dataset-table-${dataset.id}`}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="overflow-hidden"
            >
              <CsvViewer
                file={dataset.file}
                columns={dataset.columns}
                title={dataset.title}
                captionHint={`${summary} · ${labels.source} · ${dataset.source} · ${copy.sortHint}`}
                sortLabels={{ asc: copy.sortAsc, desc: copy.sortDesc, toggle: copy.sortToggle }}
              />
              {/* 建议 2：展开后的 CSV 表在窄屏容器内横滑（15 列约 2495px），补一行提示。 */}
              <ScrollHint className="mt-2">{scrollHintText('table', locale)}</ScrollHint>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}

export function FigureGallery({ figures, datasets, groups, copy, labels }: FigureGalleryProps): ReactNode {
  const [group, setGroup] = useState<FigureGroup | 'all'>('all');
  const [view, setView] = useState<'chart' | 'data'>('chart');
  const [query, setQuery] = useState('');
  const [openDatasetId, setOpenDatasetId] = useState<string | null>(null);
  const pendingDatasetId = useRef<string | null>(null);

  const visible = useMemo(() => {
    const keyword = query.trim().toLowerCase();

    return figures.filter((figure) => {
      if (group !== 'all' && figure.group !== group) {
        return false;
      }
      if (keyword.length === 0) {
        return true;
      }

      const haystack = [
        figure.title,
        figure.caption,
        figure.alt,
        figure.meta.scope,
        ...figure.meta.n.map((item) => `${item.label} ${item.value}`),
        ...figure.meta.statistics.map((item) => `${item.label} ${item.value}`),
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(keyword);
    });
  }, [figures, group, query]);

  const visibleDatasets = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (keyword.length === 0) {
      return datasets;
    }

    return datasets.filter(
      (dataset) =>
        dataset.title.toLowerCase().includes(keyword) || dataset.description.toLowerCase().includes(keyword),
    );
  }, [datasets, query]);

  const groupCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const figure of figures) {
      counts.set(figure.group, (counts.get(figure.group) ?? 0) + 1);
    }

    return counts;
  }, [figures]);

  /** 从图注的「对应派生表」跳过来：切到数据视图、展开那张表、滚到它并交出焦点。 */
  const openDataFor = (datasetId: string): void => {
    pendingDatasetId.current = datasetId;
    setView('data');
    setOpenDatasetId(datasetId);
  };

  useEffect(() => {
    const target = pendingDatasetId.current;
    if (target === null || view !== 'data') {
      return;
    }

    const card = document.getElementById(`dataset-${target}`);
    if (card === null) {
      return;
    }

    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.querySelector<HTMLButtonElement>('button')?.focus();
    pendingDatasetId.current = null;
  }, [openDatasetId, view]);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <FilterGroup
          label={labels.groupBy}
          value={group}
          onChange={(next) => {
            setGroup(next);
          }}
          items={groups.map((item) => ({
            value: item.value,
            label: item.label,
            count: item.value === 'all' ? figures.length : (groupCount.get(item.value) ?? 0),
          }))}
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative flex-1 sm:w-64">
            <span className="sr-only">{labels.search}</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle"
            />
            <Input
              type="search"
              value={query}
              placeholder={labels.searchPlaceholder}
              onChange={(event) => {
                setQuery(event.currentTarget.value);
              }}
              className="pl-9"
            />
          </label>

          <div
            role="group"
            aria-label={`${labels.chartView} / ${labels.dataView}`}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface-2 p-1"
          >
            <button
              type="button"
              onClick={() => {
                setView('chart');
              }}
              aria-pressed={view === 'chart'}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-fast',
                view === 'chart' ? 'bg-surface text-fg shadow-card' : 'text-fg-muted hover:text-fg',
              )}
            >
              {labels.chartView}
            </button>
            <button
              type="button"
              onClick={() => {
                setView('data');
              }}
              aria-pressed={view === 'data'}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-fast',
                view === 'data' ? 'bg-surface text-fg shadow-card' : 'text-fg-muted hover:text-fg',
              )}
            >
              {labels.dataView}
            </button>
          </div>
        </div>
      </div>

      <p aria-live="polite" className="font-mono text-xs text-fg-subtle">
        {view === 'chart'
          ? labels.count.replace('{total}', String(visible.length))
          : copy.datasetCount.replace('{total}', String(visibleDatasets.length))}
      </p>

      {view === 'chart' ? (
        visible.length === 0 ? (
          <p className="surface-card p-8 text-center text-sm text-fg-muted">{labels.empty}</p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {visible.map((figure) => (
              <FigurePlate
                key={figure.id}
                figure={figure}
                copy={copy}
                labels={{
                  source: labels.source,
                  scope: labels.scope,
                  copied: labels.copied,
                  copyFailed: labels.copyFailed,
                }}
                onOpenData={figure.dataset === undefined ? undefined : openDataFor}
              />
            ))}
          </div>
        )
      ) : (
        <div className="flex flex-col gap-4">
          {visibleDatasets.length === 0 ? (
            <p className="surface-card p-8 text-center text-sm text-fg-muted">{copy.emptyDatasets}</p>
          ) : (
            visibleDatasets.map((dataset) => (
              <DatasetCard
                key={dataset.id}
                dataset={dataset}
                open={openDatasetId === dataset.id}
                onToggle={() => {
                  setOpenDatasetId((current) => (current === dataset.id ? null : dataset.id));
                }}
                copy={copy}
                labels={labels}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}
FigureGallery.displayName = 'FigureGallery';
