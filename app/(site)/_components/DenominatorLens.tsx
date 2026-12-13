'use client';

import { useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/components/ui/cn';
import { claimContext, formatClaim, getClaim, type ClaimId } from '@/lib/claims';
import type { Locale } from '@/lib/i18n/config';

export interface DenominatorLensProps {
  /** 五个调用口径，按数值升序传入；顺序由页面决定，组件只负责摆位与解读。 */
  ids: readonly ClaimId[];
  locale: Locale;
  className?: string;
}

const TICK_COUNT = 31;

/**
 * 分母透视 · 游标卡尺。
 *
 * 五个调用口径放在同一把尺子上，游标停在哪个刻度，就读出那个刻度的精确含义与禁止用法。
 * 关键不在「哪个数更大」，而在每个数后面跟着的口径——所以读数面板永远可见，
 * 不靠悬停提示（触屏没有悬停，键盘用户也不该被迫悬停）。
 */
export function DenominatorLens({ ids, locale, className }: DenominatorLensProps): ReactNode {
  const entries = ids.map((id) => {
    const claim = getClaim(id, locale);
    const numeric = typeof claim.value === 'number' ? claim.value : 0;

    return { id, claim, numeric };
  });

  /** 刻度尺是图形，读数在下方列表里；读屏只需要知道这把尺子量的是什么。 */
  const scaleLabel =
    locale === 'en' ? 'Scale of five call-count scopes' : '五个调用口径的刻度尺';

  const values = entries.map((entry) => entry.numeric);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min === 0 ? 1 : max - min;
  const [activeId, setActiveId] = useState<ClaimId>(entries[0]?.id ?? ids[0] ?? 'calls.six_model_matrix');

  const active = entries.find((entry) => entry.id === activeId) ?? entries[0];
  const position = (value: number): string => `${(((value - min) / span) * 100).toFixed(2)}%`;

  return (
    <div className={cn('flex flex-col gap-5', className)}>
      <div className="surface-film grain p-5">
        <div role="img" aria-label={scaleLabel} className="relative h-16 w-full overflow-hidden">
          <span aria-hidden="true" className="absolute inset-x-0 bottom-6 h-px bg-film-line" />
          {Array.from({ length: TICK_COUNT }, (_, index) => (
            <span
              key={index}
              aria-hidden="true"
              style={{ left: `${String((index / (TICK_COUNT - 1)) * 100)}%` }}
              className={cn(
                'absolute bottom-6 w-px bg-film-line',
                index % 5 === 0 ? 'h-3' : 'h-1.5',
              )}
            />
          ))}
          {entries.map((entry) => (
            <span
              key={entry.id}
              aria-hidden="true"
              style={{ left: position(entry.numeric) }}
              className={cn(
                'absolute bottom-6 w-px transition-colors duration-fast',
                entry.id === activeId ? 'h-6 bg-brand' : 'h-4 bg-film-fg-muted',
              )}
            />
          ))}
          {active === undefined ? null : (
            <span
              aria-hidden="true"
              style={{ left: position(active.numeric) }}
              className="absolute bottom-1 h-12 w-8 -translate-x-1/2 border border-brand transition-[left] duration-base ease-out"
            />
          )}
        </div>
        {active === undefined ? null : (
          <p className="mt-3 flex flex-wrap items-baseline gap-2">
            <span className="label-num text-lg text-film-fg">{formatClaim(active.id, locale)}</span>
            <span className="text-sm text-film-fg-muted">{active.claim.label[locale]}</span>
          </p>
        )}
      </div>

      <ul className="flex flex-col divide-y divide-line border-y border-line">
        {entries.map((entry) => {
          const selected = entry.id === activeId;
          return (
            <li key={entry.id}>
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setActiveId(entry.id);
                }}
                className={cn(
                  'flex w-full flex-col gap-1 py-3 text-left transition-colors duration-fast sm:flex-row sm:items-baseline sm:gap-4',
                  'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
                  '[@media(pointer:coarse)]:min-h-11',
                  selected ? 'text-fg' : 'text-fg-muted hover:text-fg',
                )}
              >
                <span className="label-num w-40 shrink-0 whitespace-nowrap text-fg">
                  {formatClaim(entry.id, locale)}
                </span>
                <span className="text-sm leading-relaxed">{entry.claim.label[locale]}</span>
                {selected ? (
                  <span aria-hidden="true" className="hidden h-px flex-1 bg-brand sm:block" />
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      {active === undefined ? null : (
        <div aria-live="polite" className="surface-paper flex flex-col gap-2 p-5">
          <p className="eyebrow text-fg-subtle">
            {locale === 'en' ? 'Exact meaning of this tick' : '当前刻度的精确含义'}
          </p>
          <p className="text-sm leading-relaxed text-fg">{claimContext(active.id, locale)}</p>
          {active.claim.forbidden.length === 0 ? null : (
            <span className="flex flex-wrap items-center gap-1.5 pt-1">
              {active.claim.forbidden.map((word) => (
                <Badge key={word} variant="danger">
                  {locale === 'en' ? (
                    <>
                      Forbidden: <span lang="zh-CN">{word}</span>
                    </>
                  ) : (
                    <>禁写：{word}</>
                  )}
                </Badge>
              ))}
            </span>
          )}
          <p className="label-num text-fg-subtle">
            {locale === 'en' ? 'Source: ' : '出处：'}
            {/* 出处定位指向中文文档（申报书 / 论文摘要与章节），
                英文页保留中文原名并显式标注语言，读者才知道这是原文引用。 */}
            <span lang="zh-CN">{active.claim.source}</span>
          </p>
        </div>
      )}
    </div>
  );
}
