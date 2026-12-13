'use client';

import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface SpotlightProps {
  children: ReactNode;
  className?: string;
}

/** 聚光：pointermove 只写 CSS 变量，实际光斑由 globals.css 的 spotlight 工具类绘制。 */
export function Spotlight({ children, className }: SpotlightProps): ReactNode {
  const handleMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const host = event.currentTarget;
    const rect = host.getBoundingClientRect();
    host.style.setProperty('--spot-x', `${String(event.clientX - rect.left)}px`);
    host.style.setProperty('--spot-y', `${String(event.clientY - rect.top)}px`);
  };

  return (
    <div className={cn('spotlight', className)} onPointerMove={handleMove}>
      {children}
    </div>
  );
}
Spotlight.displayName = 'Spotlight';
