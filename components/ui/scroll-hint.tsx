import type { ReactNode } from 'react';
import type { Locale } from '@/lib/i18n/config';
import { cn } from '@/components/ui/cn';

/**
 * 窄屏横向滚动提示（AUDIT_visual 建议 2）。
 *
 * 宽表与代码块在 <sm 的容器里可以横滑，但手机上没有可见滚动条：在容器下方补一行
 * 只在 <sm 出现的小字，说明「可以横滑」。容器本身必须可聚焦/可滚动（表格是
 * role="region" + tabIndex，`pre` 也带 tabIndex），读屏已经能读到区域名称，
 * 所以这里 aria-hidden，避免重复播报。文案统一从 scrollHintText() 取。
 */
export type ScrollHintKind = 'table' | 'code';

const SCROLL_HINT_TEXT: Record<ScrollHintKind, Record<Locale, string>> = {
  table: {
    zh: '← 左右滑动查看完整表格 →',
    en: '← Scroll sideways for the full table →',
  },
  code: {
    zh: '← 左右滑动查看完整代码 →',
    en: '← Scroll sideways for the full code →',
  },
};

/** 取统一口径的窄屏横滑提示文案；`table` 用于表格，`code` 用于代码块。 */
export function scrollHintText(kind: ScrollHintKind, locale: Locale): string {
  return SCROLL_HINT_TEXT[kind][locale];
}

export interface ScrollHintProps {
  children: ReactNode;
  className?: string;
}

export function ScrollHint({ children, className }: ScrollHintProps): ReactNode {
  return (
    <p aria-hidden="true" className={cn('text-xs leading-relaxed text-fg-subtle sm:hidden', className)}>
      {children}
    </p>
  );
}
ScrollHint.displayName = 'ScrollHint';
