'use client';

import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { cn } from '@/components/ui/cn';

export interface MagneticProps {
  children: ReactNode;
  className?: string;
  /** 最大偏移（px）。默认 6：超过这个量级就变成"追着鼠标跑"，反而干扰点击。 */
  strength?: number;
}

const MAX_OFFSET = 6;

function clamp(value: number, limit: number): number {
  return Math.min(limit, Math.max(-limit, value));
}

/** 磁吸：位移全部走 MotionValue，鼠标移动不触发任何 React 重渲染。 */
export function Magnetic({ children, className, strength = MAX_OFFSET }: MagneticProps): ReactNode {
  const reduced = useReducedMotion() === true;
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 220, damping: 18, mass: 0.4 });
  const springY = useSpring(y, { stiffness: 220, damping: 18, mass: 0.4 });

  const handleMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (reduced) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const halfWidth = rect.width / 2;
    const halfHeight = rect.height / 2;
    const ratioX = halfWidth === 0 ? 0 : (event.clientX - (rect.left + halfWidth)) / halfWidth;
    const ratioY = halfHeight === 0 ? 0 : (event.clientY - (rect.top + halfHeight)) / halfHeight;
    x.set(clamp(ratioX * strength, strength));
    y.set(clamp(ratioY * strength, strength));
  };

  const handleLeave = (): void => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      className={cn('inline-flex', className)}
      style={{ x: springX, y: springY }}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
    >
      {children}
    </motion.div>
  );
}
Magnetic.displayName = 'Magnetic';
