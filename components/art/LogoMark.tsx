import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface LogoMarkProps {
  className?: string;
  size?: number;
}

/**
 * 站点标记：被十字准星切开的圆环 + 内圈刻度。
 * 圆环是"影像视野"，准星是"测量系统"，刻度是"分母"——三者合一才是这个项目。
 */
export function LogoMark({ className, size = 32 }: LogoMarkProps): ReactNode {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      className={cn('shrink-0', className)}
    >
      <circle cx="16" cy="16" r="11" />
      <circle cx="16" cy="16" r="5.5" strokeOpacity={0.55} />
      <path d="M16 2v6" />
      <path d="M16 24v6" />
      <path d="M2 16h6" />
      <path d="M24 16h6" />
      <path d="M16 10.5v2" />
      <path d="M16 19.5v2" />
      <path d="M10.5 16h2" />
      <path d="M19.5 16h2" />
    </svg>
  );
}
LogoMark.displayName = 'LogoMark';
