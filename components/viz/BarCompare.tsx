'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/components/ui/cn';
import { formatNumber, TONE_VAR, type VizTone } from './shared';

export interface BarCompareDatum {
  label: string;
  value: number;
  tone?: VizTone;
}

export interface BarCompareProps {
  data: BarCompareDatum[];
  max?: number;
  unit?: string;
  decimals?: number;
  animate?: boolean;
  className?: string;
  ariaLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const DURATION = 0.7;

export function BarCompare({
  data,
  max,
  unit,
  decimals = 0,
  animate = true,
  className,
  ariaLabel = 'Bar comparison',
  emptyTitle,
  emptyDescription,
}: BarCompareProps): ReactNode {
  const reduced = useReducedMotion() === true;
  const head = data[0];

  if (head === undefined) {
    return <EmptyState
        title={emptyTitle ?? 'No data yet'}
        description={emptyDescription ?? 'Nothing to compare here.'}
        className={className}
      />;
  }

  const ceiling = max ?? Math.max(...data.map((datum) => datum.value), 1);
  const shouldAnimate = animate && !reduced;
  const highest = data.reduce((best, datum) => (datum.value > best.value ? datum : best), head);
  const lowest = data.reduce((best, datum) => (datum.value < best.value ? datum : best), head);
  // 结论式描述：最高的那条与最低的那条，读者不必自己逐条比较。
  const description = `${ariaLabel} · n=${String(data.length)} · max ${highest.label} ${formatNumber(highest.value, decimals, unit)}；最低 ${lowest.label} ${formatNumber(lowest.value, decimals, unit)}`;

  return (
    <ul aria-label={description} className={cn('flex flex-col gap-3', className)}>
      {data.map((datum) => {
        const ratio = ceiling === 0 ? 0 : Math.min(1, Math.max(0, datum.value / ceiling));
        return (
          <li key={datum.label} className="flex items-center gap-3">
            <span className="w-28 shrink-0 truncate text-sm text-fg-muted sm:w-40">{datum.label}</span>
            <div className="relative h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-3">
              <motion.div
                aria-hidden="true"
                className="h-full origin-left rounded-full"
                style={{ backgroundColor: TONE_VAR[datum.tone ?? 'brand'] }}
                initial={shouldAnimate ? { scaleX: 0 } : false}
                animate={{ scaleX: ratio }}
                transition={{ duration: DURATION, ease: EASE }}
              />
            </div>
            <span className="w-24 shrink-0 text-right font-mono text-sm text-fg tabular">
              {formatNumber(datum.value, decimals, unit)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
BarCompare.displayName = 'BarCompare';
