'use client';

import { useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterGroup } from '@/components/ui/filter-group';
import { setContentStatusAction, restoreRevisionAction } from '@/app/actions/admin/content';
import type { Content, ContentRevision, ContentStatus } from '@/lib/shared/types';

export interface ContentManagerProps {
  contents: Content[];
  revisions: Record<number, ContentRevision[]>;
  labels: {
    empty: string;
    emptyDescription: string;
    draft: string;
    published: string;
    archived: string;
    publish: string;
    archive: string;
    revisions: string;
    restore: string;
    failed: string;
    all: string;
    /** 这组筛选在筛什么，读屏念给整组听。 */
    filterBy: string;
  };
}

const STATUS_BADGE: Record<ContentStatus, 'warn' | 'ok' | 'outline'> = {
  draft: 'warn',
  published: 'ok',
  archived: 'outline',
};

export function ContentManager({ contents, revisions, labels }: ContentManagerProps): ReactNode {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | ContentStatus>('all');
  const [openId, setOpenId] = useState<number | null>(null);

  const visible = filter === 'all' ? contents : contents.filter((item) => item.status === filter);

  const run = (action: () => Promise<{ ok: boolean }>): void => {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setError(labels.failed);
      }
      router.refresh();
    });
  };

  if (contents.length === 0) {
    return <EmptyState title={labels.empty} description={labels.emptyDescription} />;
  }

  return (
    <div className="flex flex-col gap-6" aria-busy={pending}>
      <FilterGroup
        label={labels.filterBy}
        value={filter}
        onChange={(next) => {
          setFilter(next as never);
        }}
        items={[{ value: 'all', label: labels.all }, { value: 'draft', label: labels.draft }, { value: 'published', label: labels.published }, { value: 'archived', label: labels.archived }]}
      />

      {error === null ? null : (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-4">
        {visible.map((content) => {
          const list = revisions[content.id] ?? [];
          const open = openId === content.id;

          return (
            <Card key={content.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={STATUS_BADGE[content.status]}>
                    {content.status === 'draft'
                      ? labels.draft
                      : content.status === 'published'
                        ? labels.published
                        : labels.archived}
                  </Badge>
                  <Badge variant="mono">{content.kind}</Badge>
                  <Badge variant="mono">v{content.version}</Badge>
                  <span className="font-mono text-xs text-fg-subtle">{content.slug}</span>
                </div>
                <CardTitle className="text-base">{content.title}</CardTitle>
                {content.summary === null ? null : <CardDescription>{content.summary}</CardDescription>}
              </CardHeader>

              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  {content.status === 'published' ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={pending}
                      aria-label={`${labels.archive} — ${content.title}`}
                      onClick={() => {
                        run(async () => setContentStatusAction({ id: content.id, status: 'archived' }));
                      }}
                    >
                      {labels.archive}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={pending}
                      aria-label={`${labels.publish} — ${content.title}`}
                      onClick={() => {
                        run(async () => setContentStatusAction({ id: content.id, status: 'published' }));
                      }}
                    >
                      {labels.publish}
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={pending || list.length === 0}
                    onClick={() => {
                      setOpenId(open ? null : content.id);
                    }}
                    aria-expanded={open}
                    aria-label={`${labels.revisions} — ${content.title}`}
                  >
                    {labels.revisions}
                    <span className="font-mono text-xs">({list.length})</span>
                  </Button>

                  {pending ? <LoaderCircle className="size-4 animate-spin text-fg-subtle" aria-hidden="true" /> : null}
                </div>

                {open ? (
                  <ul className="flex flex-col divide-y divide-line border-t border-line pt-3">
                    {list.map((revision) => (
                      <li key={revision.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                        <span className="flex flex-col gap-0.5">
                          <span className="font-mono text-sm text-fg">v{revision.version}</span>
                          <span className="text-xs text-fg-muted">
                            {revision.note ?? '无备注'} · {new Date(revision.createdAt).toISOString().slice(0, 10)}
                          </span>
                        </span>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={pending}
                          aria-label={`${labels.restore} — v${String(revision.version)}`}
                          onClick={() => {
                            run(async () =>
                              restoreRevisionAction({ contentId: content.id, version: revision.version }),
                            );
                          }}
                        >
                          <RotateCcw className="size-3.5" aria-hidden="true" />
                          {labels.restore}
                        </Button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
ContentManager.displayName = 'ContentManager';
