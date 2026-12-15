'use client';

import { useRef, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/components/ui/cn';

export type FilmStatus = 'done' | 'active' | 'planned';

export interface FilmFrame {
  id: string;
  date: string;
  title: string;
  description: string;
  status: FilmStatus;
  category: string;
  highlight?: boolean;
}

export interface FilmStripLabels {
  done: string;
  active: string;
  planned: string;
  prev: string;
  next: string;
}

export interface FilmStripProps {
  items: FilmFrame[];
  labels: FilmStripLabels;
  className?: string;
}

const STATUS_CLASS: Record<FilmStatus, string> = {
  done: 'text-ok',
  active: 'text-accent',
  planned: 'text-film-fg-muted',
};

/**
 * 胶片条时间线：一格一个节点。
 * 时间线本来就是「一张一张按顺序看」，胶片条只是把它本来的样子画出来。
 * 横向滚动 + 吸附 + 按钮翻格，键盘与触摸都能用。
 */
export function FilmStrip({ items, labels, className }: FilmStripProps): ReactNode {
  const trackRef = useRef<HTMLOListElement | null>(null);

  const scrollByFrame = (direction: 1 | -1): void => {
    const track = trackRef.current;
    if (track === null) {
      return;
    }
    const frame = track.firstElementChild;
    const step = frame === null ? 320 : frame.getBoundingClientRect().width + 16;
    track.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            scrollByFrame(-1);
          }}
          aria-label={labels.prev}
          className="inline-flex size-9 items-center justify-center rounded-sm border border-line text-fg-muted transition-colors duration-fast hover:border-line-strong hover:text-fg"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => {
            scrollByFrame(1);
          }}
          aria-label={labels.next}
          className="inline-flex size-9 items-center justify-center rounded-sm border border-line text-fg-muted transition-colors duration-fast hover:border-line-strong hover:text-fg"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      <div className="surface-film grain relative overflow-hidden">
        {/* 齿孔：上下各一排，用重复渐变画，不占 DOM。 */}
        <div
          aria-hidden="true"
          className="h-3 w-full opacity-40"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, transparent 0, transparent 14px, var(--film-fg-muted) 14px, var(--film-fg-muted) 22px)',
          }}
        />
        <ol
          ref={trackRef}
          tabIndex={0}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 py-4"
        >
          {items.map((item, index) => (
            <li
              key={item.id}
              className={cn(
                'spotlight flex w-72 shrink-0 snap-start flex-col gap-2 rounded-sm border border-film-line p-4',
                'transition-[transform,border-color,box-shadow] duration-base ease-out',
                'hover:-translate-y-1 hover:border-brand hover:shadow-[0_18px_40px_-24px_rgb(0_0_0/0.9)]',
                item.highlight === true && 'border-accent',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <time dateTime={item.date} className="label-num text-film-fg-muted">
                  {item.date}
                </time>
                <span className="label-num text-film-fg-muted">{String(index + 1).padStart(2, '0')}</span>
              </div>
              <p className="font-serif text-base leading-[1.35] font-semibold text-film-fg">{item.title}</p>
              <p className="text-sm leading-relaxed text-film-fg-muted">{item.description}</p>
              <div className="mt-auto flex items-center gap-2 pt-2">
                <span className={cn('eyebrow', STATUS_CLASS[item.status])}>{labels[item.status]}</span>
                <span aria-hidden="true" className="h-px flex-1 bg-film-line" />
                <span className="eyebrow text-film-fg-muted">{item.category}</span>
              </div>
            </li>
          ))}
        </ol>
        <div
          aria-hidden="true"
          className="h-3 w-full opacity-40"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, transparent 0, transparent 14px, var(--film-fg-muted) 14px, var(--film-fg-muted) 22px)',
          }}
        />
      </div>
    </div>
  );
}
FilmStrip.displayName = 'FilmStrip';
