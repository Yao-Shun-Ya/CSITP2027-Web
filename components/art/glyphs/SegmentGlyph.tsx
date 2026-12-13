import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface GlyphProps {
  className?: string;
  size?: number;
}

/** 分割掩膜：指标只对掩膜内的像素负责。 */
export function SegmentGlyph({ className, size = 24 }: GlyphProps): ReactNode {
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
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M8 11c1.6-2.4 4.6-2.6 6.6-.4 1.9 2.1 1.4 5-.9 6.4-2.3 1.3-5.6.2-5.7-2.8-.1-1.2.2-2.3 0-3.2z" />
    </svg>
  );
}
SegmentGlyph.displayName = 'SegmentGlyph';
