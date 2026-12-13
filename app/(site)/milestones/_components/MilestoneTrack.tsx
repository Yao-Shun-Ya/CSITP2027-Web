'use client';

import { useRef, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { cn } from '@/components/ui/cn';

export type MilestoneStatus = 'done' | 'active' | 'planned';

export interface MilestoneNode {
  id: string;
  /** ISO 日期，直接进 <time datetime>。 */
  date: string;
  title: string;
  description: string;
  status: MilestoneStatus;
  categoryLabel: string;
  statusLabel: string;
  /** 关键节点：申报截止、中期检查、结题验收。 */
  highlight: boolean;
}

export interface MilestoneTrackLabels {
  /** 轴线本身的说明，给读屏器。 */
  track: string;
  /** 关键节点的文字标记。 */
  highlight: string;
  /** 状态的前缀，例如「状态」。 */
  statusPrefix: string;
}

export interface MilestoneTrackProps {
  items: readonly MilestoneNode[];
  labels: MilestoneTrackLabels;
  className?: string;
}

const STATUS_DOT: Record<MilestoneStatus, string> = {
  done: 'border-brand bg-brand',
  active: 'border-accent bg-accent',
  planned: 'border-line-strong bg-bg',
};

/** 状态文字不是装饰：颜色只是辅助，文字才是信号源。 */
const STATUS_TEXT: Record<MilestoneStatus, string> = {
  done: 'text-fg-muted',
  active: 'text-accent',
  planned: 'text-fg-subtle',
};

const FONT = {
  done: 'font-medium',
  active: 'font-semibold',
  planned: 'font-medium',
} as const;

/**
 * 里程碑时间线：语义优先的 <ol> + <time datetime>。
 *
 * 旧版用横幅胶片条，视觉效果不错但每个节点只有一行日期文本，
 * 既没有 <time>、也没有可朗读的状态，滚动条还要靠指针。
 * 这里改成竖向档案式时间线：轴线随滚动填充（prefers-reduced-motion 下直接满格），
 * 每个节点都有 ISO 时间、分类、文字状态与关键节点标记。
 */
export function MilestoneTrack({ items, labels, className }: MilestoneTrackProps): ReactNode {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion() === true;
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start 85%', 'end 55%'],
  });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 });

  return (
    <div ref={trackRef} className={cn('relative', className)}>
      <p className="sr-only">{labels.track}</p>

      {/* 轴线：底衬 + 进度填充，两段都不承载信息，全部 aria-hidden。 */}
      <div aria-hidden="true" className="absolute top-1 bottom-1 left-[7px] w-px bg-line" />
      <motion.span
        aria-hidden="true"
        className="absolute top-1 bottom-1 left-[7px] w-px origin-top bg-brand"
        style={{ scaleY: reduced ? 1 : progress }}
      />

      <ol className="flex flex-col gap-9">
        {items.map((item) => (
          <li key={item.id} className="relative pl-8">
            <span
              aria-hidden="true"
              className={cn(
                'absolute top-1.5 left-0 size-3.5 rounded-full border',
                STATUS_DOT[item.status],
                item.highlight && 'ring-2 ring-accent/30 ring-offset-2 ring-offset-bg',
              )}
            >
              {item.status === 'active' ? (
                <span aria-hidden="true" className="absolute -inset-1 rounded-full border border-accent/40" />
              ) : null}
            </span>

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <time dateTime={item.date} className="label-num text-fg-subtle">
                {item.date}
              </time>
              <span className="eyebrow text-fg-subtle">{item.categoryLabel}</span>
              <span className={cn('eyebrow', STATUS_TEXT[item.status])}>
                <span className="sr-only">{labels.statusPrefix}</span>
                {item.statusLabel}
              </span>
              {item.highlight ? <span className="eyebrow text-accent">{labels.highlight}</span> : null}
            </div>

            <p
              className={cn(
                'mt-1 font-serif text-lg leading-snug text-fg',
                item.highlight ? 'font-bold' : FONT[item.status],
              )}
            >
              {item.title}
            </p>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-fg-muted">{item.description}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
MilestoneTrack.displayName = 'MilestoneTrack';
