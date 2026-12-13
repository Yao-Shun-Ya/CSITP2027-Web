import type { ReactNode } from 'react';
import { MetricTile } from '@/components/viz/MetricTile';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { cn } from '@/components/ui/cn';
import type { VizTone } from '@/components/viz/shared';

export interface StatGridItem {
  label: string;
  value: string;
  unit?: string;
  note?: string;
  tone?: VizTone;
}

export interface StatGridProps {
  items: StatGridItem[];
  cols?: 2 | 3 | 4;
  className?: string;
}

const COLS_CLASS: Record<2 | 3 | 4, string> = {
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-4',
};

/**
 * 指标网格：MetricTile 的网格外壳，只负责列数与错峰入场。
 *
 * 什么时候用：同一层级有 2–4 个**可以互相比较**的指标要并排读（前期工作数字、后台计数）。
 * 什么时候别用：指标之间没有可比性、或只有一个数字——单块用 MetricTile，或直接写进正文，
 * 不要为了凑成一排去硬塞第二个数字。
 *
 * 数值一律由调用方经 `formatClaim` 给出：本组件不产生、也不格式化任何数字。
 */
export function StatGrid({ items, cols = 4, className }: StatGridProps): ReactNode {
  return (
    <Stagger className={cn('grid gap-4', COLS_CLASS[cols], className)} step={0.06}>
      {items.map((item) => (
        <StaggerItem key={item.label}>
          <MetricTile
            label={item.label}
            value={item.value}
            unit={item.unit}
            note={item.note}
            tone={item.tone}
          />
        </StaggerItem>
      ))}
    </Stagger>
  );
}
