'use client';

import { useRef, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';
import { cn } from '@/components/ui/cn';

export type TimelineStatus = 'done' | 'active' | 'planned';

export interface TimelineItem {
  id: string;
  date: string;
  title: string;
  description: string;
  status: TimelineStatus;
  category: string;
  highlight?: boolean;
}

export interface TimelineTrackProps {
  items: TimelineItem[];
  orientation?: 'vertical' | 'horizontal';
  className?: string;
}

const STATUS_DOT: Record<TimelineStatus, string> = {
  done: 'bg-brand border-brand',
  active: 'bg-accent border-accent',
  planned: 'bg-bg border-line-strong',
};

/** 轴线随滚动填充：进度条不是装饰，它告诉读者"你读到哪一步了"。 */
export function TimelineTrack({
  items,
  orientation = 'vertical',
  className,
}: TimelineTrackProps): ReactNode {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion() === true;
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start 80%', 'end 60%'],
  });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 });

  if (orientation === 'horizontal') {
    return (
      <div ref={trackRef} className={cn('relative flex flex-col gap-6', className)}>
        <div aria-hidden="true" className="relative h-px w-full bg-line">
          <motion.span
            className="absolute inset-y-0 left-0 w-full origin-left bg-brand"
            style={{ scaleX: reduced ? 1 : progress }}
          />
        </div>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn('relative size-2.5 rounded-full border', STATUS_DOT[item.status])}
                >
                  {item.status === 'active' ? (
                    <span className="pulse-ring absolute inset-0 rounded-full bg-accent" />
                  ) : null}
                </span>
                <span className="font-mono text-xs text-fg-subtle tabular">{item.date}</span>
              </div>
              <p
                className={cn(
                  'text-sm leading-snug',
                  item.highlight === true ? 'font-semibold text-fg' : 'font-medium text-fg',
                )}
              >
                {item.title}
              </p>
              <p className="text-xs leading-relaxed text-fg-muted">{item.description}</p>
              <span className="eyebrow text-fg-subtle">
                {item.category}
              </span>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <div ref={trackRef} className={cn('relative pl-8', className)}>
      <div aria-hidden="true" className="absolute top-0 bottom-0 left-2 w-px bg-line" />
      <motion.span
        aria-hidden="true"
        className="absolute top-0 bottom-0 left-2 w-px origin-top bg-brand"
        style={{ scaleY: reduced ? 1 : progress }}
      />
      <ol className="flex flex-col gap-8">
        {items.map((item) => (
          <li key={item.id} className="relative flex flex-col gap-2">
            <span
              aria-hidden="true"
              className={cn(
                'absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full border',
                STATUS_DOT[item.status],
              )}
            >
              {item.status === 'active' ? (
                <span className="pulse-ring absolute inset-0 rounded-full bg-accent" />
              ) : null}
            </span>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-mono text-xs text-fg-subtle tabular">{item.date}</span>
              <span className="eyebrow text-fg-subtle">
                {item.category}
              </span>
            </div>
            <p
              className={cn(
                'text-base leading-snug',
                item.highlight === true ? 'font-bold text-fg' : 'font-medium text-fg',
              )}
            >
              {item.title}
            </p>
            <p className="text-sm leading-relaxed text-fg-muted">{item.description}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
TimelineTrack.displayName = 'TimelineTrack';
