import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export type GlowTone = 'brand' | 'accent' | 'ok' | 'warn';

export interface GlowOrbProps {
  className?: string;
  tone?: GlowTone;
  size?: number;
}

const TONE_VAR: Record<GlowTone, string> = {
  brand: 'var(--brand)',
  accent: 'var(--accent)',
  ok: 'var(--ok)',
  warn: 'var(--warn)',
};

const DEFAULT_SIZE = 320;

/**
 * 灯箱光晕：纯 CSS 径向渐变，**静态**。
 * 旧版挂 animate-pulse 做呼吸，那是廉价感的主要来源——光晕应当像灯箱一样恒亮，
 * 变化交给内容与刻度，不交给背景。
 */
export function GlowOrb({ className, tone = 'brand', size = DEFAULT_SIZE }: GlowOrbProps): ReactNode {
  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none absolute opacity-25 blur-3xl', className)}
      style={{
        width: `${String(size)}px`,
        height: `${String(size)}px`,
        backgroundImage: `radial-gradient(circle at 50% 50%, ${TONE_VAR[tone]}, transparent 68%)`,
      }}
    />
  );
}
GlowOrb.displayName = 'GlowOrb';
