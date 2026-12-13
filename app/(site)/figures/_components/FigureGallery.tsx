'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Search, Table } from 'lucide-react';
import { FigureCard } from '@/components/sections/FigureCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CsvViewer, type DataTableColumn } from '@/components/viz';
import { cn } from '@/components/ui/cn';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export type FigureGroup = 'main' | 'bench' | 'stage2' | 'mgd';

export interface GalleryFigure {
  id: string;
  group: FigureGroup;
  title: string;
  caption: string;
  alt: string;
  src: string;
  pdf?: string;
  source: string;
  claims: { id: string; display: string; context: string }[];
}

export interface GalleryDataset {
  id: string;
  title: string;
  description: string;
  file: string;
  source: string;
  columns: DataTableColumn[];
  rowCount: number;
}

export interface FigureGalleryProps {
  figures: GalleryFigure[];
  datasets: GalleryDataset[];
  groups: { value: FigureGroup | 'all'; label: string }[];
  labels: {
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
    relatedClaims: string;
  };
}

/** 一个 CSV 折叠卡：只有展开时才挂载 CsvViewer，避免 16 张表同时拉取。 */
function DatasetCard({ dataset, labels }: { dataset: GalleryDataset; labels: FigureGalleryProps['labels'] }): ReactNode {
  const [open, setOpen] = useState(false);

  return (
    <Card>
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
            onClick={() => {
              setOpen((value) => !value);
            }}
            aria-expanded={open}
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
            {labels.source}：{dataset.source}
          </span>
        </div>

        <AnimatePresence initial={false}>
          {open ? (
            <motion.div
              key="viewer"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="overflow-hidden"
            >
              <CsvViewer file={dataset.file} columns={dataset.columns} title={dataset.title} />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}

export function FigureGallery({
  figures,
  datasets,
  groups,
  labels,
}: FigureGalleryProps): ReactNode {
  const [group, setGroup] = useState<FigureGroup | 'all'>('all');
  const [view, setView] = useState<'chart' | 'data'>('chart');
  const [query, setQuery] = useState('');

  const visible = useMemo(() => {
    const keyword = query.trim().toLowerCase();

    return figures.filter((figure) => {
      if (group !== 'all' && figure.group !== group) {
        return false;
      }
      if (keyword.length === 0) {
        return true;
      }

      return (
        figure.title.toLowerCase().includes(keyword) ||
        figure.caption.toLowerCase().includes(keyword) ||
        figure.alt.toLowerCase().includes(keyword)
      );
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

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <Tabs value={group} onValueChange={(next) => { setGroup(next as FigureGroup | 'all'); }}>
          <TabsList className="flex-wrap">
            {groups.map((item) => (
              <TabsTrigger key={item.value} value={item.value}>
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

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

          <div className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface-2 p-1">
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
        {labels.count.replace('{total}', String(view === 'chart' ? visible.length : visibleDatasets.length))}
      </p>

      {view === 'chart' ? (
        visible.length === 0 ? (
          <p className="surface-card p-8 text-center text-sm text-fg-muted">{labels.empty}</p>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {visible.map((figure) => (
              <div key={figure.id} className="flex flex-col gap-3">
                <FigureCard
                  src={figure.src}
                  alt={figure.alt}
                  title={figure.title}
                  caption={figure.caption}
                  source={figure.source}
                  pdfHref={figure.pdf}
                />
                {figure.claims.length === 0 ? null : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs text-fg-subtle">{labels.relatedClaims}</span>
                    {figure.claims.map((claim) => (
                      <Badge key={claim.id} variant="mono" title={claim.context}>
                        {claim.display}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="flex flex-col gap-4">
          {visibleDatasets.map((dataset) => (
            <DatasetCard key={dataset.id} dataset={dataset} labels={labels} />
          ))}
        </div>
      )}
    </div>
  );
}
FigureGallery.displayName = 'FigureGallery';
