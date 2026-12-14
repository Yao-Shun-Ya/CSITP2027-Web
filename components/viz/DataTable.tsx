'use client';

import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/components/ui/cn';

export interface DataTableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  unit?: string;
  /** 单元格展示格式化；排序仍然按原始值。 */
  format?: (value: unknown) => string;
  /** 该列是否参与排序。默认跟随表格的 sortable。 */
  sortable?: boolean;
  /** 数值列：排序按数值而不是字典序。 */
  numeric?: boolean;
  /**
   * 允许单元格换行。
   *
   * 默认全部 `whitespace-nowrap`：数值/清单类短列不换行更好读。
   * 但「整句说明」类列（如 /compliance 的不可写清单：禁止说法 / 原因 / 可替代说法）
   * 若强制 nowrap，三列会把表格撑到 2000px+，第三列直接跑到视口外。
   * 这类列显式开 wrap，并限制每列宽度，让表格在 1440 容器内就能读完。
   */
  wrap?: boolean;
}

export type SortDirection = 'asc' | 'desc';

export interface DataTableSort {
  key: string;
  direction: SortDirection;
}

export interface DataTableSortLabels {
  /** 「升序」——用于列头按钮的可读名称。 */
  asc: string;
  /** 「降序」。 */
  desc: string;
  /** 「切换排序」。 */
  toggle: string;
}

export interface DataTableProps {
  columns: DataTableColumn[];
  rows: Record<string, unknown>[];
  caption?: string;
  /** 图注第二行：口径、行数、排序提示都可以放这里。 */
  captionHint?: string;
  highlightRow?: number;
  onRowClick?: (index: number) => void;
  maxHeight?: string;
  className?: string;
  /** 打开列头排序。默认关闭，只有真正需要对读的表才开，避免把静态清单做成控件。 */
  sortable?: boolean;
  initialSort?: DataTableSort;
  sortLabels?: DataTableSortLabels;
  /**
   * 空态文案。组件是 client 组件、拿不到服务端语言，默认给英文中性文案；
   * 中文页要显示中文就由调用方传入。当前站点各表都有行，空态不会渲染。
   */
  emptyTitle?: string;
  emptyDescription?: string;
}

const ALIGN_CLASS: Record<'left' | 'right' | 'center', string> = {
  left: 'text-left',
  right: 'text-right',
  center: 'text-center',
};

const ARIA_SORT: Record<SortDirection, 'ascending' | 'descending'> = {
  asc: 'ascending',
  desc: 'descending',
};

function renderCell(value: unknown, column: DataTableColumn): string {
  const text = column.format === undefined ? String(value ?? '—') : column.format(value);

  return column.unit === undefined || column.unit.length === 0 ? text : `${text} ${column.unit}`;
}

/** 数值列按数值排，其余按本地化字典序；空值永远沉底，不参与比较。 */
function compareValues(a: unknown, b: unknown, numeric: boolean): number {
  const emptyA = a === null || a === undefined || a === '';
  const emptyB = b === null || b === undefined || b === '';
  if (emptyA && emptyB) {
    return 0;
  }
  if (emptyA) {
    return 1;
  }
  if (emptyB) {
    return -1;
  }

  if (numeric) {
    const numberA = Number(a);
    const numberB = Number(b);
    if (Number.isFinite(numberA) && Number.isFinite(numberB)) {
      return numberA - numberB;
    }
  }

  return String(a).localeCompare(String(b));
}

export function DataTable({
  columns,
  rows,
  caption,
  captionHint,
  highlightRow,
  onRowClick,
  maxHeight,
  className,
  sortable = false,
  initialSort,
  sortLabels,
  emptyTitle,
  emptyDescription,
}: DataTableProps): ReactNode {
  const [sort, setSort] = useState<DataTableSort | null>(initialSort ?? null);

  const orderedRows = useMemo(() => {
    if (sort === null) {
      return rows;
    }

    const column = columns.find((item) => item.key === sort.key);
    if (column === undefined) {
      return rows;
    }

    const factor = sort.direction === 'asc' ? 1 : -1;
    // 带原始下标兜底，保证同值行的顺序稳定（排序后不会自己抖动）。
    return rows
      .map((row, index) => ({ row, index }))
      .sort((left, right) => {
        const result = compareValues(left.row[sort.key], right.row[sort.key], column.numeric === true);
        return result === 0 ? left.index - right.index : result * factor;
      })
      .map((entry) => entry.row);
  }, [columns, rows, sort]);

  if (rows.length === 0) {
    return <EmptyState
        title={emptyTitle ?? 'No rows yet'}
        description={emptyDescription ?? 'Nothing to show in this table.'}
        className={className}
      />;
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

  const toggleSort = (column: DataTableColumn): void => {
    setSort((current) => {
      if (current === null || current.key !== column.key) {
        return { key: column.key, direction: 'asc' };
      }

      return { key: column.key, direction: current.direction === 'asc' ? 'desc' : 'asc' };
    });
  };

  const describeAction = (column: DataTableColumn, direction: SortDirection): string => {
    const next = direction === 'asc' ? sortLabels?.asc : sortLabels?.desc;

    return next === undefined ? column.label : `${next}：${column.label}`;
  };

  return (
    <div
      // 横向/纵向可滚区域必须能被键盘聚焦，否则只用键盘的人滚不动表格（axe: scrollable-region-focusable）
      tabIndex={0}
      role="region"
      aria-label={caption}
      className={cn('overflow-auto rounded-lg border border-line', className)}
      style={maxHeight === undefined ? undefined : { maxHeight }}
    >
      <table className="w-full border-collapse text-sm">
        {caption === undefined && captionHint === undefined ? null : (
          <caption className="px-4 py-3 text-left">
            {caption === undefined ? null : <span className="block text-xs font-medium text-fg-muted">{caption}</span>}
            {captionHint === undefined ? null : (
              <span className="mt-0.5 block text-xs leading-relaxed text-fg-subtle">{captionHint}</span>
            )}
          </caption>
        )}
        <thead className="sticky top-0 z-10 bg-surface-2">
          <tr>
            {columns.map((column) => {
              const columnSortable = sortable && column.sortable !== false;
              const direction = sort !== null && sort.key === column.key ? sort.direction : null;
              const SortIcon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ChevronsUpDown;

              return (
                <th
                  key={column.key}
                  scope="col"
                  aria-sort={direction === null ? (columnSortable ? 'none' : undefined) : ARIA_SORT[direction]}
                  className={cn(
                    'border-b border-line px-3 py-2.5 font-medium whitespace-nowrap text-fg-muted',
                    ALIGN_CLASS[column.align ?? 'left'],
                  )}
                >
                  {columnSortable ? (
                    <button
                      type="button"
                      onClick={() => {
                        toggleSort(column);
                      }}
                      aria-label={describeAction(column, direction === 'asc' ? 'desc' : 'asc')}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-sm text-left transition-colors duration-fast hover:text-fg',
                        column.align === 'right' && 'flex-row-reverse',
                      )}
                    >
                      {column.label}
                      <SortIcon aria-hidden="true" className="size-3 shrink-0 text-fg-subtle" />
                    </button>
                  ) : (
                    column.label
                  )}
                  {column.unit === undefined || column.unit.length === 0 ? null : (
                    <span className="ml-1 font-mono text-xs text-fg-subtle">{column.unit}</span>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {orderedRows.map((row, index) => (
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
                clickable && 'focus-visible:bg-surface-2',
              )}
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={cn(
                    'px-3 py-2 text-fg tabular',
                    column.wrap === true ? 'max-w-[34rem] min-w-[10rem] align-top whitespace-normal' : 'whitespace-nowrap',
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
