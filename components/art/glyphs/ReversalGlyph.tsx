import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface GlyphProps {
  className?: string;
  size?: number;
}

/** 反转：同一个测量，两个方向相反的结论。 */
export function ReversalGlyph({ className, size = 24 }: GlyphProps): ReactNode {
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
      <path d="M4 8h14" />
      <path d="m14 4 4 4-4 4" />
      <path d="M20 16H6" />
      <path d="m10 12-4 4 4 4" />
    </svg>
  );
}
ReversalGlyph.displayName = 'ReversalGlyph';
