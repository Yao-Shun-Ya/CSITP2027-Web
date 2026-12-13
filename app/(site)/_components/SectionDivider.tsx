import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

interface SectionDividerProps {
  /** 刻度数量：与内容的「分段感」匹配，默认 24。 */
  ticks?: number;
  className?: string;
}

const DEFAULT_TICKS = 24;

/**
 * 分隔线：一条细线加一排刻度。
 * 刻度是装饰性的（aria-hidden），但它让「这一节到这里为止」有了物理感，
 * 与全站的标尺/审计意象保持一致。
 */
export function SectionDivider({ ticks = DEFAULT_TICKS, className }: SectionDividerProps): ReactNode {
  return (
    <div aria-hidden="true" className={cn('flex items-center gap-3', className)}>
      <span className="h-px flex-1 bg-line" />
      <span className="flex items-center gap-1">
        {Array.from({ length: ticks }, (_, index) => (
          <span
            key={index}
            className={cn('w-px bg-line-strong', index % 4 === 0 ? 'h-3' : 'h-1.5')}
          />
        ))}
      </span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
