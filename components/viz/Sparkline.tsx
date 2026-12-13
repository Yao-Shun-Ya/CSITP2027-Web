'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/components/ui/cn';
import { TONE_VAR, type VizTone } from './shared';

export interface SparklineProps {
  data: number[];
  tone?: VizTone;
  height?: number;
  showArea?: boolean;
  className?: string;
  ariaLabel?: string;
}

const VIEW_WIDTH = 120;
const PADDING = 2;
const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const DRAW_DURATION = 0.9;

export function Sparkline({
  data,
  tone = 'brand',
  height = 32,
  showArea = false,
  className,
  ariaLabel = '趋势',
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

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${String(VIEW_WIDTH)} ${String(height)}`}
      preserveAspectRatio="none"
      className={cn('w-full', className)}
      style={{ height: `${String(height)}px` }}
    >
      <title>{ariaLabel}</title>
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
