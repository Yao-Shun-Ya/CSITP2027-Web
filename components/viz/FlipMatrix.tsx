'use client';

import { useId, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/components/ui/cn';
import { TONE_VAR, type VizTone } from './shared';

export interface FlipMatrixItem {
  code: string;
  title: string;
  naive: string;
  audited: string;
  scope: string;
  tone?: VizTone;
}

export interface FlipMatrixProps {
  items: FlipMatrixItem[];
  activeIndex?: number;
  onSelect?: (index: number) => void;
  className?: string;
}

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** 反转矩阵：左边选反转，右边同时给出"读者会怎么读"与"检查后怎么读"。 */
export function FlipMatrix({ items, activeIndex, onSelect, className }: FlipMatrixProps): ReactNode {
  const [inner, setInner] = useState(0);
  const layoutId = useId();
  const reduced = useReducedMotion() === true;

  if (items.length === 0) {
    return <EmptyState title="暂无反转" description="这一组还没有可展示的结论对照。" className={className} />;
  }

  const current = Math.min(items.length - 1, Math.max(0, activeIndex ?? inner));
  const active = items[current];

  const handleSelect = (index: number): void => {
    if (activeIndex === undefined) {
      setInner(index);
    }
    onSelect?.(index);
  };

  return (
    <div className={cn('grid gap-4 lg:grid-cols-12', className)}>
      <ul className="flex flex-col gap-1 lg:col-span-5" aria-label="反转列表">
        {items.map((item, index) => {
          const selected = index === current;
          return (
            <li key={item.code}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  handleSelect(index);
                }}
                className={cn(
                  'relative flex w-full items-start gap-3 rounded-md px-3 py-2.5 text-left',
                  'transition-colors duration-fast ease-out',
                  'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
                  selected ? 'text-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
                )}
              >
                {selected ? (
                  <motion.span
                    aria-hidden="true"
                    layoutId={layoutId}
                    className="absolute inset-0 rounded-md border border-line bg-surface-2"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                ) : null}
                <span
                  aria-hidden="true"
                  className="relative z-10 mt-1 size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: TONE_VAR[item.tone ?? 'brand'] }}
                />
                <span className="relative z-10 flex min-w-0 flex-col gap-0.5">
                  <span className="font-mono text-xs text-fg-subtle">{item.code}</span>
                  <span className="text-sm font-medium">{item.title}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="lg:col-span-7">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={active?.code ?? 'empty'}
            className="surface-card flex flex-col gap-4 p-5"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: EASE }}
          >
            <div className="flex flex-col gap-1">
              <span className="label-num text-fg-subtle">
                {active?.code}
              </span>
              <h3 className="font-serif text-xl font-semibold text-fg">{active?.title}</h3>
            </div>

            <div className="flex flex-col gap-1 rounded-md border border-line bg-surface-2 p-3">
              <span className="eyebrow text-fg-subtle">读者会得出的结论</span>
              <p className="text-sm leading-relaxed text-fg-muted">{active?.naive}</p>
            </div>

            <div className="flex flex-col gap-1 rounded-md border border-brand/40 bg-brand-soft p-3">
              <span className="eyebrow text-brand">检查前置条件之后</span>
              <p className="text-sm leading-relaxed text-fg">{active?.audited}</p>
            </div>

            <p className="text-xs leading-relaxed text-fg-subtle">验证范围：{active?.scope}</p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
FlipMatrix.displayName = 'FlipMatrix';
