'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/components/ui/cn';
import { formatNumber, TONE_VAR, type VizTone } from './shared';

export interface QwkCeilingItem {
  label: string;
  value: number;
  tone?: VizTone;
}

export interface QwkCeilingProps {
  ceilings: QwkCeilingItem[];
  range?: [number, number];
  decimals?: number;
  /** 参考线（例如人类天花板）。数值必须由调用方给，组件里不写死。 */
  reference?: { value: number; label: string };
  className?: string;
  ariaLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
}

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const DURATION = 0.7;

export function QwkCeiling({
  ceilings,
  range = [0, 1],
  decimals = 3,
  reference,
  className,
  ariaLabel = 'QWK ceiling',
  emptyTitle,
  emptyDescription,
}: QwkCeilingProps): ReactNode {
  const reduced = useReducedMotion() === true;

  if (ceilings.length === 0) {
    return <EmptyState
        title={emptyTitle ?? 'No ceiling yet'}
        description={emptyDescription ?? 'Nothing to show here.'}
        className={className}
      />;
  }

  const [min, max] = range;
  const span = max - min === 0 ? 1 : max - min;
  const toPercent = (value: number): number =>
    Math.min(100, Math.max(0, ((value - min) / span) * 100));
  // 结论式描述：给出量纲与参考线，不替读者下「够不够用」的判断。
  const description = `${ariaLabel} · range ${formatNumber(min, decimals)}–${formatNumber(max, decimals)} · ${ceilings
    .map((item) => `${item.label} ${formatNumber(item.value, decimals)}`)
    .join(' · ')}${reference === undefined ? '' : ` · ref ${reference.label} ${formatNumber(reference.value, decimals)}`}`;

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <p className="sr-only">{description}</p>
      <div className="flex items-center justify-between text-xs text-fg-subtle">
        <span className="font-mono tabular">{formatNumber(min, decimals)}</span>
        {reference === undefined ? (
          <span aria-hidden="true" />
        ) : (
          <span className="font-mono text-fg-muted">
            {reference.label} {formatNumber(reference.value, decimals)}
          </span>
        )}
        <span className="font-mono tabular">{formatNumber(max, decimals)}</span>
      </div>

      <ul aria-label={ariaLabel} className="flex flex-col gap-3">
        {ceilings.map((item) => (
          <li key={item.label} className="flex items-center gap-3">
            <span className="w-28 shrink-0 truncate text-sm text-fg-muted sm:w-40">{item.label}</span>
            <div className="relative h-3 min-w-0 flex-1 rounded-full bg-surface-3">
              <motion.span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 rounded-full"
                style={{ backgroundColor: TONE_VAR[item.tone ?? 'brand'] }}
                initial={reduced ? false : { width: 0 }}
                animate={{ width: `${toPercent(item.value).toFixed(2)}%` }}
                transition={{ duration: DURATION, ease: EASE }}
              />
              {reference === undefined ? null : (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 w-px bg-fg"
                  style={{ left: `${toPercent(reference.value).toFixed(2)}%` }}
                />
              )}
            </div>
            <span className="w-16 shrink-0 text-right font-mono text-sm text-fg tabular">
              {formatNumber(item.value, decimals)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
QwkCeiling.displayName = 'QwkCeiling';
