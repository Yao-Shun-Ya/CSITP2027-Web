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
 *
 * 什么时候用：同一屏里两个**同级但不相连**的段落之间需要一个停顿（长页面的阶段切换、
 * 404 页里的功能分区）。它替代的是"再加一张卡片"和"再插一个小标题"。
 * 什么时候别用：章与章之间——那是 Section 的编号 + 细线的职责；也别连续两条叠着放，
 * 那说明版面该重新分组了。分隔线只是标点，不是结构。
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
