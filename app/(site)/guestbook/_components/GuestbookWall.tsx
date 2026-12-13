'use client';

import { useOptimistic, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { GuestbookCard } from '@/components/sections/GuestbookCard';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toggleReaction } from '@/app/actions/public/reaction';
import type { GuestbookListItem, ReactionEmoji, ReactionSummary } from '@/lib/shared/types';

const EMPTY_SUMMARY: ReactionSummary = { like: 0, insight: 0, repro: 0, question: 0 };

export interface GuestbookWallProps {
  entries: GuestbookListItem[];
  reactionMap: Record<number, ReactionSummary>;
  sort: 'new' | 'top';
  page: number;
  pageSize: number;
  total: number;
  labels: {
    sortNew: string;
    sortTop: string;
    empty: string;
    emptyDescription: string;
    prev: string;
    next: string;
    page: string;
    failed: string;
  };
}

interface OptimisticAction {
  entryId: number;
  emoji: ReactionEmoji;
  delta: 1 | -1;
}

export function GuestbookWall({
  entries,
  reactionMap,
  sort,
  page,
  pageSize,
  total,
  labels,
}: GuestbookWallProps): ReactNode {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [optimisticMap, applyOptimistic] = useOptimistic(
    reactionMap,
    (current: Record<number, ReactionSummary>, action: OptimisticAction): Record<number, ReactionSummary> => {
      const base = current[action.entryId] ?? EMPTY_SUMMARY;
      const next = Math.max(0, base[action.emoji] + action.delta);

      return { ...current, [action.entryId]: { ...base, [action.emoji]: next } };
    },
  );

  const handleReact = (entryId: number, emoji: ReactionEmoji): void => {
    setError(null);
    const current = (optimisticMap[entryId] ?? EMPTY_SUMMARY)[emoji];
    const delta: 1 | -1 = current > 0 ? -1 : 1;

    startTransition(async () => {
      applyOptimistic({ entryId, emoji, delta });

      const result = await toggleReaction({ targetType: 'guestbook', targetId: entryId, emoji });
      if (!result.ok) {
        setError(labels.failed);
      }

      router.refresh();
    });
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pushWith = (next: { sort?: 'new' | 'top'; page?: number }): void => {
    const params = new URLSearchParams();
    params.set('sort', next.sort ?? sort);
    params.set('page', String(next.page ?? page));
    router.push(`/guestbook?${params.toString()}`);
  };

  if (entries.length === 0) {
    return <EmptyState title={labels.empty} description={labels.emptyDescription} />;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          value={sort}
          onValueChange={(next) => {
            pushWith({ sort: next as 'new' | 'top', page: 1 });
          }}
        >
          <TabsList>
            <TabsTrigger value="new">{labels.sortNew}</TabsTrigger>
            <TabsTrigger value="top">{labels.sortTop}</TabsTrigger>
          </TabsList>
        </Tabs>

        <span className="font-mono text-xs text-fg-subtle tabular">
          {labels.page.replace('{page}', String(page)).replace('{total}', String(totalPages))}
        </span>
      </div>

      {error === null ? null : (
        <p role="status" className="text-sm text-danger">
          {error}
        </p>
      )}

      <Stagger className="grid gap-6 lg:grid-cols-2" step={0.06}>
        {entries.map((entry) => (
          <StaggerItem key={entry.id}>
            <GuestbookCard
              id={entry.id}
              name={entry.displayName}
              affiliation={entry.affiliation ?? undefined}
              message={entry.message}
              createdAt={entry.createdAt}
              reactions={optimisticMap[entry.id] ?? EMPTY_SUMMARY}
              onReact={(emoji) => {
                handleReact(entry.id, emoji);
              }}
            />
          </StaggerItem>
        ))}
      </Stagger>

      {totalPages <= 1 ? null : (
        <nav aria-label="分页" className="flex items-center justify-center gap-4">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page <= 1 || pending}
            onClick={() => {
              pushWith({ page: page - 1 });
            }}
          >
            {labels.prev}
          </Button>
          <span className="font-mono text-sm text-fg-muted tabular">
            {page} / {totalPages}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={page >= totalPages || pending}
            onClick={() => {
              pushWith({ page: page + 1 });
            }}
          >
            {labels.next}
          </Button>
        </nav>
      )}
    </div>
  );
}
GuestbookWall.displayName = 'GuestbookWall';
