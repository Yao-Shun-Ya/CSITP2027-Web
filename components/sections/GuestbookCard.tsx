'use client';

import { useMemo, type ReactNode } from 'react';
import { useI18n } from '@/lib/i18n/provider';
import type { ReactionEmoji } from '@/lib/shared/types';
import { cn } from '@/components/ui/cn';

export interface GuestbookCardProps {
  id: number | string;
  name: string;
  affiliation?: string;
  message: string;
  createdAt: number | string;
  reactions: Record<ReactionEmoji, number>;
  onReact?: (emoji: ReactionEmoji) => void;
  isRead?: boolean;
  className?: string;
}

const REACTION_EMOJI: Record<ReactionEmoji, string> = {
  like: '👍',
  insight: '💡',
  repro: '🔁',
  question: '❓',
};

const REACTION_LABEL_KEY: Record<ReactionEmoji, 'guestbook.reaction.like' | 'guestbook.reaction.insight' | 'guestbook.reaction.repro' | 'guestbook.reaction.question'> = {
  like: 'guestbook.reaction.like',
  insight: 'guestbook.reaction.insight',
  repro: 'guestbook.reaction.repro',
  question: 'guestbook.reaction.question',
};

const REACTION_ORDER: readonly ReactionEmoji[] = ['like', 'insight', 'repro', 'question'];
/** 固定时区格式化：服务端与浏览器时区不同也不会出现 hydration mismatch。 */
const DISPLAY_TIME_ZONE = 'Asia/Shanghai';

export function GuestbookCard({
  id,
  name,
  affiliation,
  message,
  createdAt,
  reactions,
  onReact,
  isRead,
  className,
}: GuestbookCardProps): ReactNode {
  const { t } = useI18n();
  const handleReact = onReact;

  const { dateText, isoText } = useMemo(() => {
    const date = new Date(createdAt);
    if (Number.isNaN(date.getTime())) {
      return { dateText: String(createdAt), isoText: undefined };
    }
    return {
      dateText: new Intl.DateTimeFormat('zh-CN', {
        dateStyle: 'medium',
        timeZone: DISPLAY_TIME_ZONE,
      }).format(date),
      isoText: date.toISOString(),
    };
  }, [createdAt]);

  return (
    <article className={cn('surface-card spotlight flex flex-col gap-3 p-5', className)} data-entry={id}>
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <span className="font-serif text-base font-semibold text-fg">{name}</span>
          {affiliation === undefined ? null : (
            <span className="text-xs text-fg-muted">{affiliation}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isRead === undefined ? null : (
            <span
              className={cn(
                'rounded-sm border px-1.5 py-0.5 label-num',
                isRead ? 'border-line text-fg-subtle' : 'border-brand/40 text-brand',
              )}
            >
              {isRead ? t('guestbook.read') : t('guestbook.unread')}
            </span>
          )}
          <time dateTime={isoText} className="font-mono text-xs text-fg-subtle tabular">
            {dateText}
          </time>
        </div>
      </header>

      <p className="text-sm leading-relaxed whitespace-pre-wrap text-fg">{message}</p>

      <footer className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        {REACTION_ORDER.map((emoji) => {
          const count = reactions[emoji] ?? 0;
          const label = t(REACTION_LABEL_KEY[emoji]);
          if (handleReact === undefined) {
            return (
              <span
                key={emoji}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2 py-1 text-xs text-fg-muted"
              >
                <span aria-hidden="true">{REACTION_EMOJI[emoji]}</span>
                {label}
                <span className="font-mono tabular">{count}</span>
              </span>
            );
          }
          return (
            <button
              key={emoji}
              type="button"
              aria-label={`${label}（${String(count)}）`}
              onClick={() => {
                handleReact(emoji);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2 py-1 text-xs text-fg-muted',
                'transition-colors duration-fast ease-out hover:border-line-strong hover:text-fg',
                'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
              )}
            >
              <span aria-hidden="true">{REACTION_EMOJI[emoji]}</span>
              {label}
              <span className="font-mono tabular">{count}</span>
            </button>
          );
        })}
      </footer>
    </article>
  );
}
GuestbookCard.displayName = 'GuestbookCard';
