'use client';

import { useState, type ReactNode } from 'react';
import { cn } from '@/components/ui/cn';
import { IndexCard, type IndexCardProps } from './IndexCard';

export interface PathGroup {
  id: string;
  label: string;
  description: string;
  items: IndexCardProps[];
}

export interface PathFinderProps {
  question: string;
  groups: PathGroup[];
  className?: string;
}

/**
 * 路径筛选：读者按「我想做什么」选，而不是按「我们有什么」选。
 * 这是首页引导的核心——它把 12 个入口从一堆并列链接，变成几条有目的的路。
 * 「全部」也是一条路径，所以不需要额外的兜底分支。
 */
export function PathFinder({ question, groups, className }: PathFinderProps): ReactNode {
  const [activeId, setActiveId] = useState<string>(groups[0]?.id ?? '');
  const active = groups.find((group) => group.id === activeId) ?? groups[0];

  return (
    <div className={cn('flex flex-col gap-6', className)}>
      <div className="flex flex-col gap-3">
        <p className="font-serif text-lg font-semibold text-fg">{question}</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label={question}>
          {groups.map((group) => {
            const selected = group.id === active?.id;
            return (
              <button
                key={group.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setActiveId(group.id);
                }}
                className={cn(
                  'pressable border-beam rounded-md border px-3 py-2 text-sm transition-colors duration-fast',
                  'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
                  '[@media(pointer:coarse)]:min-h-11',
                  selected
                    ? 'border-brand bg-brand-soft text-brand shadow-[0_0_20px_-8px_var(--brand)]'
                    : 'border-line bg-surface text-fg-muted hover:border-line-strong hover:text-fg',
                )}
              >
                {group.label}
              </button>
            );
          })}
        </div>
        {active === undefined ? null : (
          <p className="max-w-2xl text-sm leading-relaxed text-fg-muted">{active.description}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(active?.items ?? []).map((item) => (
          <IndexCard key={item.href} {...item} />
        ))}
      </div>
    </div>
  );
}
PathFinder.displayName = 'PathFinder';
