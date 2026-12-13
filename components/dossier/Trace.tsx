'use client';

import { useMemo, type ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface TraceProps {
  /** 归一化到 0–1 的读数序列，按时间从旧到新。 */
  values: number[];
  label?: string;
  className?: string;
}

const VIEW_W = 200;
const VIEW_H = 40;

/**
 * 监护走线：实时事件的呈现方式。
 * 医院里看活动是看走线，不是看一堆会呼吸的圆点——所以这里画一条线，
 * 事件是线上的起伏。它是静态的：数据变了才重画，不做无限动画。
 */
export function Trace({ values, label, className }: TraceProps): ReactNode {
  const { path, lastX } = useMemo(() => {
    if (values.length === 0) {
      return { path: '', lastX: 0 };
    }

    const step = values.length === 1 ? VIEW_W : VIEW_W / (values.length - 1);
    const points = values.map((value, index) => {
      const clamped = Math.min(1, Math.max(0, value));
      const x = index * step;
      const y = VIEW_H - 4 - clamped * (VIEW_H - 8);
      return `${x.toFixed(2)} ${y.toFixed(2)}`;
    });

    return { path: `M${points.join(' L')}`, lastX: (values.length - 1) * step };
  }, [values]);

  return (
    <div className={cn('surface-film grain flex flex-col gap-2 p-4', className)}>
      {label === undefined ? null : <p className="eyebrow text-film-fg-muted">{label}</p>}
      <svg
        role="img"
        aria-label={label ?? 'trace'}
        viewBox={`0 0 ${String(VIEW_W)} ${String(VIEW_H)}`}
        preserveAspectRatio="none"
        className="h-16 w-full text-brand"
      >
        <line
          x1={0}
          y1={VIEW_H - 4}
          x2={VIEW_W}
          y2={VIEW_H - 4}
          stroke="currentColor"
          strokeOpacity={0.25}
          strokeWidth={0.5}
          vectorEffect="non-scaling-stroke"
        />
        {path.length === 0 ? null : (
          <path
            d={path}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            style={{ filter: 'drop-shadow(0 0 6px var(--brand))' }}
          />
        )}
        {values.length === 0 ? null : (
          <line
            x1={lastX}
            y1={2}
            x2={lastX}
            y2={VIEW_H - 2}
            stroke="var(--accent)"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
    </div>
  );
}
Trace.displayName = 'Trace';
