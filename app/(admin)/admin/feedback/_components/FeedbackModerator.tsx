'use client';

import { useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Check, LoaderCircle, MailOpen, Trash2, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  deleteGuestbookAction,
  markGuestbookReadAction,
  moderateGuestbookAction,
} from '@/app/actions/admin/guestbook';
import type { GuestbookListItem, GuestbookStatus } from '@/lib/shared/types';

export interface FeedbackModeratorProps {
  entries: GuestbookListItem[];
  labels: {
    empty: string;
    approve: string;
    reject: string;
    markRead: string;
    markUnread: string;
    delete: string;
    confirmDelete: string;
    failed: string;
    pending: string;
    approved: string;
    rejected: string;
    spam: string;
    read: string;
    unread: string;
  };
}

const STATUS_BADGE: Record<GuestbookStatus, 'warn' | 'ok' | 'danger' | 'outline'> = {
  pending: 'warn',
  approved: 'ok',
  rejected: 'danger',
  spam: 'outline',
};

export function FeedbackModerator({ entries, labels }: FeedbackModeratorProps): ReactNode {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | GuestbookStatus>('pending');
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const visible = filter === 'all' ? entries : entries.filter((entry) => entry.status === filter);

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

  if (entries.length === 0) {
    return <EmptyState title={labels.empty} description="访客提交留言后会出现在这里。" />;
  }

  return (
    <div className="flex flex-col gap-6">
      <Tabs
        value={filter}
        onValueChange={(next) => {
          setFilter(next as 'all' | GuestbookStatus);
        }}
      >
        <TabsList className="flex-wrap">
          <TabsTrigger value="all">全部</TabsTrigger>
          <TabsTrigger value="pending">{labels.pending}</TabsTrigger>
          <TabsTrigger value="approved">{labels.approved}</TabsTrigger>
          <TabsTrigger value="rejected">{labels.rejected}</TabsTrigger>
          <TabsTrigger value="spam">{labels.spam}</TabsTrigger>
        </TabsList>
      </Tabs>

      {error === null ? null : (
        <p role="status" className="text-sm text-danger">
          {error}
        </p>
      )}

      {visible.length === 0 ? (
        <p className="text-sm text-fg-muted">{labels.empty}</p>
      ) : (
        <div className="flex flex-col gap-4">
          {visible.map((entry) => (
            <Card key={entry.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={STATUS_BADGE[entry.status]}>
                    {entry.status === 'pending'
                      ? labels.pending
                      : entry.status === 'approved'
                        ? labels.approved
                        : entry.status === 'rejected'
                          ? labels.rejected
                          : labels.spam}
                  </Badge>
                  <Badge variant={entry.isRead ? 'outline' : 'brand'}>
                    {entry.isRead ? labels.read : labels.unread}
                  </Badge>
                  <span className="font-mono text-xs text-fg-subtle tabular">
                    {new Date(entry.createdAt).toISOString().slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
                <CardTitle className="text-base">
                  {entry.displayName}
                  {entry.affiliation === null ? null : (
                    <span className="ml-2 font-sans text-sm font-normal text-fg-muted">{entry.affiliation}</span>
                  )}
                </CardTitle>
              </CardHeader>

              <CardContent className="flex flex-col gap-4">
                <p className="text-sm leading-relaxed whitespace-pre-wrap text-fg">{entry.message}</p>

                <div className="flex flex-wrap items-center gap-2">
                  {entry.status === 'approved' ? null : (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={pending}
                      onClick={() => {
                        run(async () => moderateGuestbookAction({ id: entry.id, status: 'approved' }));
                      }}
                    >
                      <Check className="size-3.5" aria-hidden="true" />
                      {labels.approve}
                    </Button>
                  )}

                  {entry.status === 'rejected' ? null : (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={pending}
                      onClick={() => {
                        run(async () => moderateGuestbookAction({ id: entry.id, status: 'rejected' }));
                      }}
                    >
                      <X className="size-3.5" aria-hidden="true" />
                      {labels.reject}
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    onClick={() => {
                      run(async () => markGuestbookReadAction({ id: entry.id, isRead: !entry.isRead }));
                    }}
                  >
                    <MailOpen className="size-3.5" aria-hidden="true" />
                    {entry.isRead ? labels.markUnread : labels.markRead}
                  </Button>

                  {confirmId === entry.id ? (
                    <>
                      <span className="text-sm text-danger">{labels.confirmDelete}</span>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        disabled={pending}
                        onClick={() => {
                          setConfirmId(null);
                          run(async () => deleteGuestbookAction({ id: entry.id }));
                        }}
                      >
                        {labels.delete}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setConfirmId(null);
                        }}
                      >
                        取消
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={pending}
                      onClick={() => {
                        setConfirmId(entry.id);
                      }}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      {labels.delete}
                    </Button>
                  )}

                  {pending ? <LoaderCircle className="size-4 animate-spin text-fg-subtle" aria-hidden="true" /> : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
FeedbackModerator.displayName = 'FeedbackModerator';
