'use client';

import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { motion, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { cn } from '@/components/ui/cn';

export interface CountUpProps {
  /** 数字必须由外部传入：组件里不写任何口径数字。 */
  value: number | string;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}

const NUMERIC_PATTERN = /^-?\d+(\.\d+)?$/;

/** 只有纯数字字符串才参与滚动；带单位或千分位的文案原样输出，避免被误解析。 */
function toNumber(value: number | string): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const cleaned = value.replace(/,/g, '').trim();

  return NUMERIC_PATTERN.test(cleaned) ? Number.parseFloat(cleaned) : null;
}

export function CountUp({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  duration = 1.6,
  className,
}: CountUpProps): ReactNode {
  const reduced = useReducedMotion() === true;
  const numeric = toNumber(value);
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, margin: '-12% 0px' });
  const motionValue = useMotionValue(0);
  const spring = useSpring(motionValue, { duration: duration * 1000, bounce: 0 });

  const formatter = useMemo(
    () =>
      new Intl.NumberFormat('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }),
    [decimals],
  );

  const text = useTransform(spring, (latest: number) => `${prefix}${formatter.format(latest)}${suffix}`);
  const finalText = numeric === null ? `${prefix}${String(value)}${suffix}` : `${prefix}${formatter.format(numeric)}${suffix}`;

  useEffect(() => {
    if (numeric === null || reduced || !inView) {
      return;
    }
    motionValue.set(numeric);
  }, [inView, motionValue, numeric, reduced]);

  if (numeric === null || reduced) {
    return (
      <span ref={ref} className={cn('tabular', className)}>
        {finalText}
      </span>
    );
  }

  // 滚动中的中间值对读屏没有意义：对外只暴露终值。
  // 注意不能用 aria-label 挂在裸 <span> 上——generic role 禁止 aria-label（axe: aria-prohibited-attr）。
  // 正确做法是视觉数字 aria-hidden，另起一个 sr-only 文本节点承载终值。
  return (
    <span ref={ref} className={cn('tabular', className)}>
      <motion.span aria-hidden="true">{text}</motion.span>
      <span className="sr-only">{finalText}</span>
    </span>
  );
}
CountUp.displayName = 'CountUp';
