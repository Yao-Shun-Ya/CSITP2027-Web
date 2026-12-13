'use client';

import type { KeyboardEvent, ReactNode } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/components/ui/cn';

export interface DataTableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  unit?: string;
  format?: (value: unknown) => string;
}

export interface DataTableProps {
  columns: DataTableColumn[];
  rows: Record<string, unknown>[];
  caption?: string;
  highlightRow?: number;
  onRowClick?: (index: number) => void;
  maxHeight?: string;
  className?: string;
}

const ALIGN_CLASS: Record<'left' | 'right' | 'center', string> = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
};

function renderCell(value: unknown, column: DataTableColumn): string {
  const text = column.format === undefined ? String(value ?? '—') : column.format(value);

  return column.unit === undefined || column.unit.length === 0 ? text : `${text} ${column.unit}`;
}

export function DataTable({
  columns,
  rows,
  caption,
  highlightRow,
  onRowClick,
  maxHeight,
  className,
}: DataTableProps): ReactNode {
  if (rows.length === 0) {
    return <EmptyState title="暂无数据" description="这张表还没有可展示的行。" className={className} />;
  }

  const handleRowClick = onRowClick;
  const clickable = handleRowClick !== undefined;

  const handleKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, index: number): void => {
    if (handleRowClick === undefined) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleRowClick(index);
    }
  };

  return (
    <div
      className={cn('overflow-auto rounded-lg border border-line', className)}
      style={maxHeight === undefined ? undefined : { maxHeight }}
    >
      <table className="w-full border-collapse text-sm">
        {caption === undefined ? null : (
          <caption className="px-4 py-3 text-left text-xs text-fg-subtle">{caption}</caption>
        )}
        <thead className="sticky top-0 z-10 bg-surface-2">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'border-b border-line px-3 py-2.5 font-medium whitespace-nowrap text-fg-muted',
                  ALIGN_CLASS[column.align ?? 'left'],
                )}
              >
                {column.label}
                {column.unit === undefined || column.unit.length === 0 ? null : (
                  <span className="ml-1 font-mono text-xs text-fg-subtle">{column.unit}</span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={index}
              tabIndex={clickable ? 0 : undefined}
              aria-selected={highlightRow === index ? true : undefined}
              onClick={
                handleRowClick === undefined
                  ? undefined
                  : () => {
                      handleRowClick(index);
                    }
              }
              onKeyDown={(event) => {
                handleKeyDown(event, index);
              }}
              className={cn(
                'scan-row border-b border-line last:border-b-0',
                'transition-colors duration-fast',
                clickable && 'cursor-pointer',
                highlightRow === index && 'bg-brand-soft',
                clickable && 'focus-visible:bg-surface-2 focus-visible:outline-none',
              )}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    'px-3 py-2 whitespace-nowrap text-fg tabular',
                    ALIGN_CLASS[column.align ?? 'left'],
                    column.align === 'right' && 'font-mono',
                  )}
                >
                  {renderCell(row[column.key], column)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
DataTable.displayName = 'DataTable';
