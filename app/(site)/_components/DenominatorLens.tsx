'use client';

import { useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/components/ui/cn';

/**
 * 一条调用口径的**已格式化**数据。
 *
 * ⚠️ 这个组件是客户端组件，但它**不能**再去 `import` `@/lib/claims`：
 * `lib/claims` 会把整个 `content/claims.json`（148 KB）+ zod 校验器打进浏览器。
 * 曾实测首页为此多下载 123.6 KB（首屏 JS 的 29%）。
 * 因此所有按语言取好的文案、以及尺子定位用的数值，都由服务端页面算好后当 props 传进来。
 * props 必须是可序列化的纯数据（不能传函数），所以这里只有字符串 / 数字 / 布尔。
 */
export interface DenominatorLensEntry {
  /** 口径 id，仅用于 React key 与 `aria-pressed` 的比较，不参与取数。 */
  id: string;
  /** 已格式化好的「数字 + 单位」，例如「270,324 次」。 */
  display: string;
  /** 该口径的名称，例如「六模型 CXR 主矩阵交付 cell」。 */
  label: string;
  /** 当前刻度的精确含义（带口径限定的完整句）。 */
  context: string;
  /** 禁止用法关键词。原样是中文，英文页需要标 `lang`。 */
  forbidden: readonly string[];
  /** 出处定位，指向中文原始文档。 */
  source: string;
  /** 用于在刻度尺上定位的数值。 */
  numeric: number;
}

/** 已经按 locale 取好的界面文案：客户端不再判断语言。 */
export interface DenominatorLensLabels {
  /** 刻度尺的 aria-label，例如「五个调用口径的刻度尺」。 */
  scale: string;
  /** 读数面板的小标题，例如「当前刻度的精确含义」。 */
  scope: string;
  /** 禁写徽标的可见前缀，例如「禁写：」。 */
  forbiddenPrefix: string;
  /** 出处的可见前缀，例如「出处：」。 */
  sourceLabel: string;
  /**
   * 禁写关键词的语言标记：英文页传 `'zh-CN'`（关键词是中文原文），
   * 中文页传 `null`（同语言，不需要重复标注）。这是数据，不是语言判断。
   */
  forbiddenLang: 'zh-CN' | null;
}

export interface DenominatorLensProps {
  /** 五个调用口径，按数值升序传入；顺序由页面决定，组件只负责摆位与解读。 */
  entries: readonly DenominatorLensEntry[];
  labels: DenominatorLensLabels;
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
export function DenominatorLens({ entries, labels, className }: DenominatorLensProps): ReactNode {
  const numeric = entries.map((entry) => entry.numeric);
  const min = Math.min(...numeric);
  const max = Math.max(...numeric);
  const span = max - min === 0 ? 1 : max - min;
  const [activeId, setActiveId] = useState<string>(entries[0]?.id ?? '');

  const active = entries.find((entry) => entry.id === activeId) ?? entries[0];
  const position = (value: number): string => `${(((value - min) / span) * 100).toFixed(2)}%`;

  return (
    <div className={cn('flex flex-col gap-5', className)}>
      <div className="surface-film grain p-5">
        <div role="img" aria-label={labels.scale} className="relative h-16 w-full overflow-hidden">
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
            <span className="label-num text-lg text-film-fg">{active.display}</span>
            <span className="text-sm text-film-fg-muted">{active.label}</span>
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
                  {entry.display}
                </span>
                <span className="text-sm leading-relaxed">{entry.label}</span>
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
          <p className="eyebrow text-fg-subtle">{labels.scope}</p>
          <p className="text-sm leading-relaxed text-fg">{active.context}</p>
          {active.forbidden.length === 0 ? null : (
            <span className="flex flex-wrap items-center gap-1.5 pt-1">
              {active.forbidden.map((word) => (
                <Badge key={word} variant="danger">
                  {labels.forbiddenPrefix}
                  {labels.forbiddenLang === null ? (
                    word
                  ) : (
                    <span lang={labels.forbiddenLang}>{word}</span>
                  )}
                </Badge>
              ))}
            </span>
          )}
          <p className="label-num text-fg-subtle">
            {labels.sourceLabel}
            {/* 出处定位指向中文文档（申报书 / 论文摘要与章节），
                英文页保留中文原名并显式标注语言，读者才知道这是原文引用。 */}
            <span lang="zh-CN">{active.source}</span>
          </p>
        </div>
      )}
    </div>
  );
}
DenominatorLens.displayName = 'DenominatorLens';
