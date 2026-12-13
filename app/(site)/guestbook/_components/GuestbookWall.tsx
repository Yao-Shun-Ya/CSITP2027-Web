'use client';

import { useOptimistic, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { GuestbookCard } from '@/components/sections/GuestbookCard';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterGroup } from '@/components/ui/filter-group';
import { toggleReaction } from '@/app/actions/public/reaction';
import type { GuestbookListItem, ReactionEmoji, ReactionSummary } from '@/lib/shared/types';

const EMPTY_SUMMARY: ReactionSummary = { like: 0, insight: 0, repro: 0, question: 0 };

export interface GuestbookWallLabels {
  sortNew: string;
  sortTop: string;
  /** 这组按钮在按什么排序——读屏念给整组。 */
  sortBy: string;
  empty: string;
  emptyDescription: string;
  /** 空墙时展示的「提交 → 审核 → 公开」三步。 */
  emptySteps: readonly string[];
  emptyStepsLabel: string;
  emptyCta: string;
  /** 待审核条数提示；数据库不可用时为 undefined，此时不显示。 */
  pendingHint?: string;
  prev: string;
  next: string;
  page: string;
  paginationLabel: string;
  failed: string;
}

export interface GuestbookWallProps {
  entries: GuestbookListItem[];
  reactionMap: Record<number, ReactionSummary>;
  sort: 'new' | 'top';
  page: number;
  pageSize: number;
  total: number;
  labels: GuestbookWallLabels;
}

interface OptimisticAction {
  entryId: number;
  emoji: ReactionEmoji;
  delta: 1 | -1;
}

/**
 * 空墙不是错误状态，是「规则使然」的正常状态。
 * 所以这里不写「暂无数据」了事，而是把三件事说清楚：
 * 为什么是空的（先审核后公开）、流程是什么、现在能不能自己写一条。
 */
function GuestbookEmptyState({ labels }: { labels: GuestbookWallLabels }): ReactNode {
  return (
    <div className="flex flex-col gap-5">
      <EmptyState
        title={labels.empty}
        description={labels.emptyDescription}
        action={
          <Button asChild variant="primary">
            <a href="#form">{labels.emptyCta}</a>
          </Button>
        }
      />

      <div className="surface-paper flex flex-col gap-3 p-5">
        <p className="eyebrow text-fg-subtle">{labels.emptyStepsLabel}</p>
        <ol className="flex flex-col gap-2">
          {labels.emptySteps.map((step, index) => (
            <li key={step} className="flex items-baseline gap-3 text-sm text-fg-muted">
              <span className="label-num shrink-0 text-fg-subtle">{String(index + 1).padStart(2, '0')}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        {labels.pendingHint === undefined ? null : (
          <p className="border-t border-line pt-3 text-sm text-fg">{labels.pendingHint}</p>
        )}
      </div>
    </div>
  );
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
    return <GuestbookEmptyState labels={labels} />;
  }

  return (
    <div className="flex flex-col gap-6" aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <FilterGroup
          label={labels.sortBy}
          value={sort}
          onChange={(next) => {
            pushWith({ sort: next, page: 1 });
          }}
          items={[
            { value: 'new', label: labels.sortNew },
            { value: 'top', label: labels.sortTop },
          ]}
        />

        <span className="label-num text-fg-subtle">
          {labels.page.replace('{page}', String(page))} / {totalPages}
        </span>
      </div>

      {/* 失败播报：反应失败时读屏要能听见，而不是只看到一行红字。 */}
      <p role="alert" className="text-sm text-danger">
        {error ?? ''}
      </p>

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
        <nav aria-label={labels.paginationLabel} className="flex items-center justify-center gap-4">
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
          <span className="label-num text-fg-muted">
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
