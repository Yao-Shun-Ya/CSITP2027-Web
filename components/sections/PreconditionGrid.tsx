'use client';

import type { ReactNode } from 'react';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { cn } from '@/components/ui/cn';
import { TONE_VAR, type VizTone } from '@/components/viz/shared';

export interface PreconditionItem {
  code: string;
  title: string;
  description: string;
  failureExample?: string;
  /**
   * 「失败示例」这个前缀的本地化文案。
   * 组件是 client 组件、拿不到服务端字典，语言只能由调用方传进来；
   * 不传时保留中文默认值（既有页面零改动），en 页由调用方传 'Failure example: '。
   */
  failureLabel?: string;
  tone?: VizTone;
}

export interface PreconditionGridProps {
  items: PreconditionItem[];
  onSelect?: (index: number) => void;
  className?: string;
}

/** 前置条件网格：每张卡先说判据，再给一个"不满足会怎样"的具体例子。 */
export function PreconditionGrid({ items, onSelect, className }: PreconditionGridProps): ReactNode {
  const handleSelect = onSelect;
  const interactive = handleSelect !== undefined;

  return (
    <Stagger className={cn('grid gap-4 sm:grid-cols-2', className)} step={0.08}>
      {items.map((item, index) => {
        const body = (
          <>
            <span
              aria-hidden="true"
              className="size-2 rounded-full"
              style={{ backgroundColor: TONE_VAR[item.tone ?? 'brand'] }}
            />
            <span className="flex min-w-0 flex-col gap-1.5">
              <span className="eyebrow text-fg-subtle">
                {item.code}
              </span>
              {/* 卡片标题必须是真标题：用 h3 而不是加了 font-serif 的 span，
                  否则读屏与「按标题跳转」都看不到它，等于这张卡没有名字。 */}
              <h3 className="font-serif text-lg leading-snug font-semibold text-fg">
                {item.title}
              </h3>
              <span className="text-sm leading-relaxed text-fg-muted">{item.description}</span>
              {item.failureExample === undefined ? null : (
                <span className="mt-1 rounded-sm border border-danger/40 bg-surface-2 px-2 py-1 text-xs leading-relaxed text-fg-muted">
                  {item.failureLabel ?? '失败示例：'}
                  {item.failureExample}
                </span>
              )}
            </span>
          </>
        );

        return (
          <StaggerItem key={item.code}>
            {interactive ? (
              <button
                type="button"
                onClick={() => {
                  handleSelect(index);
                }}
                className={cn(
                  'surface-card spotlight flex w-full items-start gap-3 p-5 text-left',
                  'transition-[transform,box-shadow,border-color] duration-base ease-out',
                  'hover:-translate-y-0.5 hover:border-line-strong hover:shadow-raised',
                  'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
                )}
              >
                {body}
              </button>
            ) : (
              <div className="surface-card spotlight flex items-start gap-3 p-5">{body}</div>
            )}
          </StaggerItem>
        );
      })}
    </Stagger>
  );
}
PreconditionGrid.displayName = 'PreconditionGrid';
