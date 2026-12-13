import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface GlyphProps {
  className?: string;
  size?: number;
}

/** Bootstrap：一条重采样出来的分布，箭头表示"再抽一次"。 */
export function BootstrapGlyph({ className, size = 24 }: GlyphProps): ReactNode {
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
      <path d="M3 19c3 0 3.6-9 9-9s6 9 9 9" />
      <path d="M18 4v4h-4" />
      <path d="M18 8a5 5 0 0 0-4.6-3" />
    </svg>
  );
}
BootstrapGlyph.displayName = 'BootstrapGlyph';
