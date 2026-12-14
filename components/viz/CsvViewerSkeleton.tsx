'use client';

import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/components/ui/cn';

/** 占位行数：与真实表格首屏高度接近，展开动画结束后不产生跳动。 */
const SKELETON_ROWS = [0, 1, 2, 3, 4];

export interface CsvViewerSkeletonProps {
  className?: string;
}

/**
 * 数据表的加载占位。
 *
 * 两个地方共用同一份 DOM，保证「展开派生表」的观感不变：
 * 1. `CsvViewer` 自己 fetch CSV 时的 loading 态；
 * 2. `next/dynamic` 懒加载 `CsvViewer` 代码块时的 fallback。
 *
 * 无障碍：外层常驻 `aria-busy` + `aria-live="polite"`，骨架只是装饰（Skeleton 自带 aria-hidden），
 * 没有把任何真实内容藏进 aria-hidden。
 */
export function CsvViewerSkeleton({ className }: CsvViewerSkeletonProps): ReactNode {
  return (
    <div className={cn('flex flex-col gap-2', className)} aria-busy="true" aria-live="polite">
      {SKELETON_ROWS.map((row) => (
        <Skeleton key={row} className="h-8 w-full" />
      ))}
    </div>
  );
}
CsvViewerSkeleton.displayName = 'CsvViewerSkeleton';
