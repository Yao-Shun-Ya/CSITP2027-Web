'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Progress as ProgressPrimitive } from 'radix-ui';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from './cn';

export type Tone = 'brand' | 'accent' | 'ok' | 'warn' | 'danger';

const TONE_BG: Record<Tone, string> = {
  brand: 'bg-brand',
  accent: 'bg-accent',
  ok: 'bg-ok',
  warn: 'bg-warn',
  danger: 'bg-danger',
};

const TONE_VAR: Record<Tone, string> = {
  brand: 'var(--brand)',
  accent: 'var(--accent)',
  ok: 'var(--ok)',
  warn: 'var(--warn)',
  danger: 'var(--danger)',
};

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export interface ProgressProps extends ComponentProps<typeof ProgressPrimitive.Root> {
  tone?: Tone;
}

/**
 * 指示条自己画：Radix 的 Indicator 用 transform 位移，
 * 与 motion 的 width 动画叠加会变成双重位移。
 */
export function Progress({
  className,
  value,
  max = 100,
  tone = 'brand',
  ...props
}: ProgressProps): ReactNode {
  const current = value ?? 0;
  const percent = max === 0 ? 0 : Math.min(100, Math.max(0, (current / max) * 100));
  // 降级：motion 只在非 reduced 时播入场；reduced 下第一时间落到最终宽度，不再动。
  const reduced = useReducedMotion() === true;

  return (
    <ProgressPrimitive.Root
      value={current}
      max={max}
      className={cn('relative h-2 w-full overflow-hidden rounded-full bg-surface-3', className)}
      {...props}
    >
      <motion.div
        aria-hidden="true"
        className={cn('h-full rounded-full', TONE_BG[tone])}
        initial={reduced ? false : { width: 0 }}
        animate={{ width: `${String(percent)}%` }}
        transition={reduced ? { duration: 0 } : { duration: 0.6, ease: EASE }}
      />
    </ProgressPrimitive.Root>
  );
}
Progress.displayName = 'Progress';

export interface ProgressRingProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  tone?: Tone;
  className?: string;
  label?: string;
}

const RING_SIZE = 64;
const RING_STROKE = 6;

export function ProgressRing({
  value,
  max = 100,
  size = RING_SIZE,
  strokeWidth = RING_STROKE,
  tone = 'brand',
  className,
  label,
}: ProgressRingProps): ReactNode {
  const percent = max === 0 ? 0 : Math.min(1, Math.max(0, value / max));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  // 降级：不做 0.7s 的描边入场，直接呈现最终进度。
  const reduced = useReducedMotion() === true;

  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${String(size)} ${String(size)}`}
      className={cn('-rotate-90', className)}
    >
      <title>{label ?? 'progress'}</title>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="var(--surface-3)"
        strokeWidth={strokeWidth}
      />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={TONE_VAR[tone]}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        initial={reduced ? false : { strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: circumference * (1 - percent) }}
        transition={reduced ? { duration: 0 } : { duration: 0.7, ease: EASE }}
      />
    </svg>
  );
}
ProgressRing.displayName = 'ProgressRing';
