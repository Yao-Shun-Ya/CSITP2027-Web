import type { ReactNode } from 'react';
import { CountUp } from '@/components/motion/CountUp';
import { cn } from '@/components/ui/cn';
import { Sparkline } from './Sparkline';
import { TONE_VAR, type VizTone } from './shared';

export interface MetricTileProps {
  label: string;
  value: string | number;
  unit?: string;
  note?: string;
  tone?: VizTone;
  trend?: number[];
  icon?: ReactNode;
  className?: string;
}

/** 指标磁贴：数字交给 CountUp 滚动，趋势交给 Sparkline，自己不写任何数值。 */
export function MetricTile({
  label,
  value,
  unit,
  note,
  tone = 'brand',
  trend,
  icon,
  className,
}: MetricTileProps): ReactNode {
  return (
    <div className={cn('surface-card flex flex-col gap-3 p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <span className="eyebrow text-fg-subtle">{label}</span>
        {icon === undefined ? null : (
          <span aria-hidden="true" className="text-fg-subtle">
            {icon}
          </span>
        )}
      </div>

      {/* 数字走等宽 + tabular：衬线数字与无衬线单位混排会显得像两个字体。 */}
      <p className="flex items-baseline gap-2">
        <span className="font-mono text-3xl font-bold text-fg tabular">
          <CountUp value={value} />
        </span>
        {unit === undefined ? null : <span className="text-sm text-fg-muted">{unit}</span>}
      </p>

      {trend === undefined ? null : (
        <Sparkline data={trend} tone={tone} showArea ariaLabel={`${label} · trend`} />
      )}

      {note === undefined ? null : (
        <p className="flex items-start gap-2 text-xs leading-relaxed text-fg-muted">
          <span
            aria-hidden="true"
            className="mt-1 size-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: TONE_VAR[tone] }}
          />
          {note}
        </p>
      )}
    </div>
  );
}
MetricTile.displayName = 'MetricTile';
