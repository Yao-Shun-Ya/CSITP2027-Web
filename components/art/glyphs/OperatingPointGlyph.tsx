import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface GlyphProps {
  className?: string;
  size?: number;
}

/** 操作点：滑块位置就是阈值，阈值线一动结论就翻面。 */
export function OperatingPointGlyph({ className, size = 24 }: GlyphProps): ReactNode {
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
      <path d="M3 15h18" />
      <circle cx="9" cy="15" r="2.5" />
      <path d="M16 4v16" />
      <path d="M13 7h6" />
    </svg>
  );
}
OperatingPointGlyph.displayName = 'OperatingPointGlyph';
