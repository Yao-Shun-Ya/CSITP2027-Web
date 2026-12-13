'use client';

import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from './cn';

export interface FilterGroupItem<T extends string> {
  value: T;
  label: string;
  /** 可选计数，显示在标签右侧（等宽数字）。 */
  count?: number;
}

export interface FilterGroupProps<T extends string> {
  items: readonly FilterGroupItem<T>[];
  value: T;
  onChange: (value: T) => void;
  /**
   * 这一组筛选在筛什么，读屏会念出来。
   * 省略时退化为本地化的「筛选 / Filter」——比没有名字好，但能写具体就该写具体。
   */
  label?: string;
  className?: string;
}

/**
 * 筛选组 —— 注意：**它不是 Tabs**。
 *
 * 早前这个站用 `Tabs`/`TabsTrigger` 实现"按组过滤同一份内容"，
 * 结果 5 个 `role="tab"` 全都带 `aria-controls`，指向根本不存在的 `tabpanel`（内容根本没有分区渲染），
 * axe 判定为 **critical：aria-valid-attr-value**。
 *
 * 语义上的区别很硬：
 * - `tab` 必须有一个与之一一对应的 panel，切换 tab 等于换内容容器；
 * - 这里所有"标签"共用一个内容区，只是过滤，属于**一组开关**：
 *   `role="group"` + 每个按钮 `aria-pressed`。
 *
 * 键盘行为沿用浏览器原生：Tab 进组，方向键不拦截（不是 radiogroup，不需要 roving tabindex），
 * 用户用 Tab 逐个走过按钮、回车/空格切换 —— 与"筛选器"的心智一致。
 */
export function FilterGroup<T extends string>({
  items,
  value,
  onChange,
  label,
  className,
}: FilterGroupProps<T>): ReactNode {
  const { t } = useI18n();
  const groupLabel = label ?? t('filter.group');

  return (
    <div
      role="group"
      aria-label={groupLabel}
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-lg border border-line bg-surface-2 p-1',
        className,
      )}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={active}
            onClick={() => {
              onChange(item.value);
            }}
            className={cn(
              'relative inline-flex items-center justify-center rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap',
              'transition-colors duration-fast ease-out',
              'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
              active ? 'text-fg' : 'text-fg-muted hover:text-fg',
            )}
          >
            {item.label}
            {item.count === undefined ? null : (
              <span className="label-num ml-1.5 text-xs text-fg-subtle">{item.count}</span>
            )}
            {active ? (
              <motion.span
                aria-hidden="true"
                layoutId={`filter-${groupLabel}`}
                className="absolute inset-0 -z-10 rounded-md bg-surface shadow-card"
                transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
FilterGroup.displayName = 'FilterGroup';
