'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/components/ui/cn';
import { formatNumber, TONE_VAR, type VizTone } from './shared';

export interface CensusGroup {
  label: string;
  rows: number;
  duplicateKeys?: number;
}

export interface DenominatorCensusProps {
  total: number;
  uniform: number;
  nonUniform: CensusGroup[];
  /** 点阵行数；列数固定，总点数 = rows × COLS。 */
  rows?: number;
  bytes?: string;
  className?: string;
  ariaLabel?: string;
}

interface Segment {
  label: string;
  rows: number;
  duplicateKeys?: number;
  tone: VizTone;
  dots: number;
}

const COLS = 40;
const DEFAULT_ROWS = 20;
const MAX_ROWS = 40;

export function DenominatorCensus({
  total,
  uniform,
  nonUniform,
  rows = DEFAULT_ROWS,
  bytes,
  className,
  ariaLabel = '分母普查',
}: DenominatorCensusProps): ReactNode {
  const [hovered, setHovered] = useState<number | null>(null);
  const matrixRows = Math.min(MAX_ROWS, Math.max(1, rows));
  const dotCount = matrixRows * COLS;

  const { segments, dotSegments } = useMemo(() => {
    const perDot = total === 0 ? 0 : total / dotCount;
    const sources: Omit<Segment, 'dots'>[] = [
      { label: '均匀分母', rows: uniform, tone: 'brand' },
      ...nonUniform.map((group) => ({
        label: group.label,
        rows: group.rows,
        duplicateKeys: group.duplicateKeys,
        // 有重复键的分组单独标红：它是"同一份数据被算了两次"的那一类。
        tone: (group.duplicateKeys !== undefined && group.duplicateKeys > 0 ? 'danger' : 'warn') as VizTone,
      })),
    ];

    let used = 0;
    const built: Segment[] = sources.map((source, index) => {
      const share = perDot === 0 ? 0 : Math.round(source.rows / perDot);
      const dots = index === sources.length - 1 ? dotCount - used : Math.min(dotCount - used, share);
      used += Math.max(0, dots);
      return { ...source, dots: Math.max(0, dots) };
    });

    const flat: number[] = [];
    built.forEach((segment, index) => {
      for (let count = 0; count < segment.dots; count += 1) {
        flat.push(index);
      }
    });
    while (flat.length < dotCount) {
      flat.push(built.length - 1);
    }

    return { segments: built, dotSegments: flat };
  }, [dotCount, nonUniform, total, uniform]);

  if (total === 0) {
    return <EmptyState title="暂无普查结果" description="还没有可展示的文件计数。" className={className} />;
  }

  const active = hovered === null ? undefined : segments[hovered];
  const perDot = total / dotCount;
  // 可读等价物：点阵是给眼睛的，屏幕阅读器读同一份数据（分组 + 行数 + 重复键）。
  const description = `共 ${formatNumber(total, 0)} 个文件；每点约 ${formatNumber(perDot, 1)} 个文件；${segments
    .map(
      (segment) =>
        `${segment.label} ${formatNumber(segment.rows, 0)} 行${segment.duplicateKeys === undefined ? '' : `（重复键 ${formatNumber(segment.duplicateKeys, 0)}）`}`,
    )
    .join('；')}`;

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <p className="sr-only">{description}</p>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="eyebrow text-fg-subtle">
          每点 ≈ {formatNumber(perDot, 1)} 个文件
        </p>
        {bytes === undefined ? null : (
          <p className="font-mono text-xs text-fg-subtle tabular">{bytes}</p>
        )}
      </div>

      <div
        role="img"
        aria-label={ariaLabel}
        onPointerLeave={() => {
          setHovered(null);
        }}
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${String(COLS)}, minmax(0, 1fr))` }}
      >
        {dotSegments.map((segmentIndex, index) => {
          const segment = segments[segmentIndex];
          return (
            <span
              key={index}
              onPointerEnter={() => {
                setHovered(segmentIndex);
              }}
              className="aspect-square rounded-full transition-opacity duration-fast"
              style={{
                backgroundColor: TONE_VAR[segment?.tone ?? 'brand'],
                opacity: hovered === null || hovered === segmentIndex ? 1 : 0.35,
              }}
            />
          );
        })}
      </div>

      <div role="status" className="min-h-10 rounded-md border border-line bg-surface-2 px-3 py-2 text-xs text-fg-muted">
        {active === undefined ? (
          <span>悬停任一格查看该分组的行数与重复键。</span>
        ) : (
          <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-medium text-fg">{active.label}</span>
            <span className="font-mono tabular">{formatNumber(active.rows, 0)} 行</span>
            {active.duplicateKeys === undefined ? null : (
              <span className="font-mono text-danger tabular">
                重复键 {formatNumber(active.duplicateKeys, 0)}
              </span>
            )}
          </span>
        )}
      </div>

      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
        {segments.map((segment, index) => (
          <li key={segment.label} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2 rounded-full"
              style={{ backgroundColor: TONE_VAR[segment.tone] }}
            />
            {segment.label}
            <button
              type="button"
              onClick={() => {
                setHovered(index);
              }}
              onFocus={() => {
                setHovered(index);
              }}
              aria-label={`${segment.label}：${formatNumber(segment.rows, 0)} 行`}
              aria-pressed={hovered === index}
              className="font-mono text-fg-subtle underline-offset-2 hover:text-fg hover:underline focus-visible:text-fg focus-visible:underline"
            >
              {formatNumber(segment.rows, 0)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
DenominatorCensus.displayName = 'DenominatorCensus';
