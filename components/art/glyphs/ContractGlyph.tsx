import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface GlyphProps {
  className?: string;
  size?: number;
}

/** 契约：先写下交付什么、交付多少，再谈结果。 */
export function ContractGlyph({ className, size = 24 }: GlyphProps): ReactNode {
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
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4" />
      <path d="m9 14 2 2 4-4" />
    </svg>
  );
}
ContractGlyph.displayName = 'ContractGlyph';
