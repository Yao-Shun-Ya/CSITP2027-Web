'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { RefreshCw, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/layout/Container';
import { useI18n } from '@/lib/i18n/provider';

interface CopyEntry {
  zh: string;
  en: string;
}

const COPY = {
  reload: { zh: '刷新页面', en: 'Reload the page' },
  reloadNote: {
    zh: '先点「重试」；如果同一个错误反复出现，就刷新整页——临时网络错误与旧缓存通常一次刷新就好。两种都不行时，把下面的错误码发给我们。',
    en: 'Try “Retry” first. If the same error keeps coming back, reload the whole page — transient network errors and stale caches usually clear on one reload. If both fail, send us the error code below.',
  },
  summaryLabel: { zh: '错误摘要', en: 'Error summary' },
  summary: {
    zh: '这一页在渲染时抛出了异常，页面内容没有生成。错误详情已记入服务器日志，这里只给你一个可以反馈的错误码。',
    en: 'This page threw while rendering, so its content was never produced. Details are in the server log; the only thing shown here is a code you can report.',
  },
} satisfies Record<string, CopyEntry>;

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * 路由级错误边界。
 *
 * 它只做三件事：说清楚"哪一步坏了"（不暴露堆栈与内部路径）、给一个重试按钮、
 * 再给一个"重试无效时怎么办"的明确下一步（刷新整页）。
 * 堆栈与 message 一律不进 DOM，只进 console——内部路径不该出现在读者眼前。
 */
export default function RouteError({ error, reset }: ErrorPageProps): ReactNode {
  const { locale, t } = useI18n();
  const text = (entry: CopyEntry): string => entry[locale];

  useEffect(() => {
    // 只把摘要打进控制台：完整 message 可能含内部路径，不该出现在用户面前。
    console.error('[app/error]', error.digest ?? 'no-digest');
  }, [error.digest]);

  return (
    <div className="flex min-h-dvh items-center py-24">
      <Container size="sm">
        <div className="surface-card flex flex-col gap-6 p-8">
          <div className="flex flex-col gap-2">
            <p className="eyebrow text-danger">{t('error.title')}</p>
            <h1 className="font-serif text-2xl font-bold text-fg sm:text-3xl">{t('error.subtitle')}</h1>
            <p className="text-sm leading-relaxed text-fg-muted">{text(COPY.summary)}</p>
          </div>

          <div className="flex flex-col gap-1 border-y border-line py-4">
            <p className="eyebrow text-fg-subtle">{text(COPY.summaryLabel)}</p>
            <dl className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
              <div className="flex items-baseline gap-2">
                <dt className="text-xs text-fg-muted">{t('error.generic.code')}</dt>
                <dd className="label-num text-fg">{error.digest ?? '—'}</dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={() => {
                reset();
              }}
            >
              <RotateCcw className="size-4" aria-hidden="true" />
              {t('error.retry')}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                window.location.reload();
              }}
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              {text(COPY.reload)}
            </Button>
            <Button asChild variant="ghost">
              <Link href="/">{t('error.backHome')}</Link>
            </Button>
          </div>

          <p className="text-xs leading-relaxed text-fg-subtle">{text(COPY.reloadNote)}</p>
        </div>
      </Container>
    </div>
  );
}
