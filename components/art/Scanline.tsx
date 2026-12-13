'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/components/ui/cn';

export interface ScanlineProps {
  className?: string;
  duration?: number;
}

const DEFAULT_DURATION = 7;

/**
 * 扫描线：一条细线沿 y 轴往返，拖尾渐隐。
 * 意象来自审计——"逐行核对"，所以它必须匀速，不能有回弹。
 * 位移量用百分比：运动层与容器等高，-100% → 100% 正好完整扫过一遍。
 */
export function Scanline({ className, duration = DEFAULT_DURATION }: ScanlineProps): ReactNode {
  const reduced = useReducedMotion() === true;

  return (
    <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}>
      <motion.div
        className="absolute inset-0"
        initial={{ y: '-100%' }}
        animate={reduced ? { y: '0%' } : { y: ['-100%', '100%'] }}
        transition={
          reduced
            ? { duration: 0 }
            : { duration, repeat: Number.POSITIVE_INFINITY, repeatType: 'mirror', ease: 'linear' }
        }
      >
        <div
          className="absolute inset-x-0 bottom-0 h-24"
          style={{
            backgroundImage:
              'linear-gradient(to bottom, transparent 0%, var(--spot) 78%, var(--brand) 99%, transparent 100%)',
            maskImage:
              'linear-gradient(to right, transparent 0%, black 18%, black 82%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to right, transparent 0%, black 18%, black 82%, transparent 100%)',
          }}
        />
      </motion.div>
    </div>
  );
}
Scanline.displayName = 'Scanline';
