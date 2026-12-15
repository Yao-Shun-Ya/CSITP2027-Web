'use client';

import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle, Pencil, RotateCcw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterGroup } from '@/components/ui/filter-group';
import { setContentStatusAction, restoreRevisionAction } from '@/app/actions/admin/content';
import { ContentEditor, type ContentEditorLabels } from './ContentEditor';
import type { Content, ContentRevision, ContentStatus } from '@/lib/shared/types';

export interface ContentManagerProps {
  contents: Content[];
  revisions: Record<number, ContentRevision[]>;
  labels: {
    /** 新建区的 h2 与说明。 */
    createHeading: string;
    /** 清单区的 h2、计数与筛选空态。 */
    listHeading: string;
    countLabel: string;
    filterEmpty: string;
    empty: string;
    emptyDescription: string;
    draft: string;
    published: string;
    archived: string;
    publish: string;
    archive: string;
    edit: string;
    revisions: string;
    restore: string;
    failed: string;
    all: string;
    /** 这组筛选在筛什么，读屏念给整组听。 */
    filterBy: string;
    /** 新建/编辑表单的文案（字段、按钮、校验、状态）。 */
    editor: ContentEditorLabels;
  };
}

const STATUS_BADGE: Record<ContentStatus, 'warn' | 'ok' | 'outline'> = {
  draft: 'warn',
  published: 'ok',
  archived: 'outline',
};

/**
 * 后台内容工作区：上方「新建草稿」表单 + 下方内容清单。
 *
 * 空库时也必须能新建（原先只渲染 EmptyState，`saveContentAction` 没有调用方），
 * 所以新建表单不依赖 `contents` 是否为空；清单为空/筛选无结果时在清单区显示空态。
 * 所有写入都只落 SQLite 的 `contents` 表，前台仍由 `content/` 文件驱动（页首已如实说明）。
 */
export function ContentManager({ contents, revisions, labels }: ContentManagerProps): ReactNode {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | ContentStatus>('all');
  const [openId, setOpenId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  // 编辑表单收起后要还焦点的卡片 id（用 ref：只做 DOM 焦点恢复，不触发额外渲染）。
  const refocusRef = useRef<number | null>(null);

  const visible = filter === 'all' ? contents : contents.filter((item) => item.status === filter);
  // 新建默认 lang=zh；同 kind+slug 的已有中文记录会被 upsert，先在表单里拦下。
  const existingDraftKeys = contents
    .filter((item) => item.lang === 'zh')
    .map((item) => `${item.kind}:${item.slug}`);

  const run = (action: () => Promise<{ ok: boolean }>): void => {
    setError(null);
    setStatus(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) {
        setError(labels.failed);
      }
      router.refresh();
    });
  };

  // 编辑表单收起（保存成功/取消）后把焦点还回该卡的「编辑」按钮，键盘用户不会掉到 body。
  useEffect(() => {
    if (editingId !== null || refocusRef.current === null) {
      return;
    }
    const target = refocusRef.current;
    refocusRef.current = null;
    document.getElementById(`content-edit-${String(target)}`)?.focus();
  }, [editingId]);

  const handleSaved = (version: number, mode: 'create' | 'edit', contentId?: number): void => {
    setError(null);
    if (mode === 'create') {
      // 新建的是草稿：把筛选拨回「全部」并清空版本展开，确保新记录在清单里可见。
      setFilter('all');
      setOpenId(null);
      setStatus(labels.editor.savedCreate.replace('{version}', String(version)));
    } else {
      if (contentId !== undefined) {
        refocusRef.current = contentId;
      }
      setEditingId(null);
      setStatus(labels.editor.savedEdit.replace('{version}', String(version)));
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="admin-content-create" className="flex flex-col gap-4">
        <h2 id="admin-content-create" className="font-serif text-xl font-bold text-fg">
          {labels.createHeading}
        </h2>
        <Card>
          <CardContent className="pt-5">
            <ContentEditor
              mode="create"
              labels={labels.editor}
              existingKeys={existingDraftKeys}
              onSaved={(version) => {
                handleSaved(version, 'create');
              }}
            />
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="admin-content-list" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="admin-content-list" className="font-serif text-xl font-bold text-fg">
            {labels.listHeading}
          </h2>
          <span className="label-num text-fg-subtle">
            {labels.countLabel.replace('{count}', String(contents.length))}
          </span>
        </div>

        {status === null ? null : (
          <p role="status" aria-live="polite" className="text-sm text-ok">
            {status}
          </p>
        )}

        {error === null ? null : (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        {contents.length === 0 ? (
          <EmptyState title={labels.empty} description={labels.emptyDescription} />
        ) : (
          <div className="flex flex-col gap-6" aria-busy={pending}>
            <FilterGroup
              label={labels.filterBy}
              value={filter}
              onChange={(next) => {
                setFilter(next as never);
              }}
              items={[
                { value: 'all', label: labels.all },
                { value: 'draft', label: labels.draft },
                { value: 'published', label: labels.published },
                { value: 'archived', label: labels.archived },
              ]}
            />

            {visible.length === 0 ? (
              <p className="text-sm text-fg-muted">{labels.filterEmpty}</p>
            ) : (
              <div className="flex flex-col gap-4">
                {visible.map((content) => {
                  const list = revisions[content.id] ?? [];
                  const open = openId === content.id;
                  const editing = editingId === content.id;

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
                        {content.summary === null ? null : (
                          <CardDescription>{content.summary}</CardDescription>
                        )}
                      </CardHeader>

                      <CardContent className="flex flex-col gap-4">
                        {editing ? (
                          <ContentEditor
                            key={content.id}
                            mode="edit"
                            content={content}
                            labels={labels.editor}
                            onSaved={(version) => {
                              handleSaved(version, 'edit', content.id);
                            }}
                            onCancel={() => {
                              refocusRef.current = content.id;
                              setEditingId(null);
                            }}
                          />
                        ) : (
                          <>
                            <div className="flex flex-wrap items-center gap-2">
                              {content.status === 'published' ? (
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  disabled={pending}
                                  aria-label={`${labels.archive} — ${content.title}`}
                                  onClick={() => {
                                    run(async () =>
                                      setContentStatusAction({ id: content.id, status: 'archived' }),
                                    );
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
                                    run(async () =>
                                      setContentStatusAction({ id: content.id, status: 'published' }),
                                    );
                                  }}
                                >
                                  {labels.publish}
                                </Button>
                              )}

                              <Button
                                id={`content-edit-${String(content.id)}`}
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={pending}
                                aria-label={`${labels.edit} — ${content.title}`}
                                onClick={() => {
                                  setError(null);
                                  setStatus(null);
                                  setOpenId(null);
                                  setEditingId(content.id);
                                }}
                              >
                                <Pencil className="size-3.5" aria-hidden="true" />
                                {labels.edit}
                              </Button>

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

                              {pending ? (
                                <LoaderCircle
                                  className="size-4 animate-spin text-fg-subtle"
                                  aria-hidden="true"
                                />
                              ) : null}
                            </div>

                            {open ? (
                              <ul className="flex flex-col divide-y divide-line border-t border-line pt-3">
                                {list.map((revision) => (
                                  <li
                                    key={revision.id}
                                    className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                                  >
                                    <span className="flex flex-col gap-0.5">
                                      <span className="font-mono text-sm text-fg">
                                        v{revision.version}
                                      </span>
                                      <span className="text-xs text-fg-muted">
                                        {revision.note ?? '无备注'} ·{' '}
                                        {new Date(revision.createdAt).toISOString().slice(0, 10)}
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
                                          restoreRevisionAction({
                                            contentId: content.id,
                                            version: revision.version,
                                          }),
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
                          </>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
ContentManager.displayName = 'ContentManager';
