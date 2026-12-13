'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/components/ui/cn';
import { DataTable, type DataTableColumn, type DataTableSortLabels } from './DataTable';

export interface CsvViewerProps {
  file: string;
  columns: DataTableColumn[];
  title?: string;
  /** 图注第二行：行数、列数、出处与排序提示。 */
  captionHint?: string;
  /** 默认开启列头排序：派生数据表是给人对读的，不是静态清单。 */
  sortable?: boolean;
  sortLabels?: DataTableSortLabels;
  className?: string;
}

type ViewerState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; rows: Record<string, unknown>[] };

/** 手写解析：只需要引号、逗号与换行三种规则，不值得为此引一个依赖。 */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index] ?? '';

    if (inQuotes) {
      if (char !== '"') {
        field += char;
        continue;
      }
      if (text[index + 1] === '"') {
        field += '"';
        index += 1;
        continue;
      }
      inQuotes = false;
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === ',') {
      row.push(field);
      field = '';
      continue;
    }
    if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') {
        index += 1;
      }
      row.push(field);
      field = '';
      if (row.length > 1 || (row[0] ?? '').length > 0) {
        rows.push(row);
      }
      row = [];
      continue;
    }

    field += char;
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function toRecords(matrix: string[][]): Record<string, unknown>[] {
  const header = matrix[0];
  if (header === undefined) {
    return [];
  }

  return matrix.slice(1).map((cells) => {
    const record: Record<string, unknown> = {};
    header.forEach((key, index) => {
      record[key] = cells[index] ?? '';
    });
    return record;
  });
}

const SKELETON_ROWS = [0, 1, 2, 3, 4];

export function CsvViewer({
  file,
  columns,
  title,
  captionHint,
  sortable = true,
  sortLabels,
  className,
}: CsvViewerProps): ReactNode {
  const [state, setState] = useState<ViewerState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetch(file, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`CSV request failed: ${String(response.status)}`);
        }
        return response.text();
      })
      .then((text) => {
        if (active) {
          setState({ status: 'ready', rows: toRecords(parseCsv(text)) });
        }
      })
      .catch(() => {
        if (active) {
          setState({ status: 'error' });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [file]);

  if (state.status === 'loading') {
    return (
      <div className={cn('flex flex-col gap-2', className)} aria-busy="true" aria-live="polite">
        {SKELETON_ROWS.map((row) => (
          <Skeleton key={row} className="h-8 w-full" />
        ))}
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <EmptyState
        title="Failed to load the data table"
        description="The file is unavailable right now. Retry later, or download the raw CSV."
        className={className}
      />
    );
  }

  return (
    <DataTable
      columns={columns}
      rows={state.rows}
      caption={title}
      captionHint={captionHint}
      sortable={sortable}
      sortLabels={sortLabels}
      className={className}
    />
  );
}
CsvViewer.displayName = 'CsvViewer';
