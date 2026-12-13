import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface GlyphProps {
  className?: string;
  size?: number;
}

/** 分母漏斗：上面是全部样本，下面漏出来的是能被计入的分子。 */
export function DenominatorGlyph({ className, size = 24 }: GlyphProps): ReactNode {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0', className)}
    >
      <path d="M3 4h18l-7 8.5V19l-4 2v-8.5z" />
      <path d="M8 22h8" />
    </svg>
  );
}
DenominatorGlyph.displayName = 'DenominatorGlyph';
