'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/components/ui/cn';
import { formatNumber, TONE_VAR, type VizTone } from './shared';

export interface SparklineProps {
  data: number[];
  tone?: VizTone;
  height?: number;
  showArea?: boolean;
  className?: string;
  /** 图表的对象，例如「月度提交数」。屏幕阅读器会先读它。 */
  ariaLabel?: string;
  /** 一句话结论；不传就按首末值、极小值与极大值自动生成。 */
  summary?: string;
  unit?: string;
}

const VIEW_WIDTH = 120;
const PADDING = 2;
const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const DRAW_DURATION = 0.9;

/** 自动结论：只描述点能证明的三件事——起点、终点、极值，不外推趋势。 */
function describe(data: readonly number[], unit?: string): string {
  const first = data[0];
  const last = data[data.length - 1];
  if (first === undefined || last === undefined) {
    return '';
  }

  const min = Math.min(...data);
  const max = Math.max(...data);
  const suffix = unit === undefined || unit.length === 0 ? '' : ` ${unit}`;

  return `n=${String(data.length)} · first ${formatNumber(first, 2)}${suffix} · last ${formatNumber(last, 2)}${suffix}；最低 ${formatNumber(min, 2)}${suffix}，最高 ${formatNumber(max, 2)}${suffix}`;
}

export function Sparkline({
  data,
  tone = 'brand',
  height = 32,
  showArea = false,
  className,
  ariaLabel = 'Trend',
  summary,
  unit,
}: SparklineProps): ReactNode {
  const reduced = useReducedMotion() === true;

  if (data.length < 2) {
    return null;
  }

  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min === 0 ? 1 : max - min;
  const step = (VIEW_WIDTH - PADDING * 2) / (data.length - 1);

  const coords = data.map((value, index) => ({
    x: PADDING + index * step,
    y: PADDING + (1 - (value - min) / span) * (height - PADDING * 2),
  }));

  const line = coords
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(' ');
  const area = `${line} L${(VIEW_WIDTH - PADDING).toFixed(2)} ${String(height)} L${String(PADDING)} ${String(height)} Z`;
  const stroke = TONE_VAR[tone];
  const description = summary ?? describe(data, unit);

  return (
    <svg
      role="img"
      aria-label={`${ariaLabel}：${description}`}
      viewBox={`0 0 ${String(VIEW_WIDTH)} ${String(height)}`}
      preserveAspectRatio="none"
      className={cn('w-full', className)}
      style={{ height: `${String(height)}px` }}
    >
      <title>{ariaLabel}</title>
      <desc>{description}</desc>
      {showArea ? <path d={area} fill={stroke} fillOpacity={0.14} stroke="none" /> : null}
      <motion.path
        d={line}
        fill="none"
        stroke={stroke}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: DRAW_DURATION, ease: EASE }}
      />
    </svg>
  );
}
Sparkline.displayName = 'Sparkline';
