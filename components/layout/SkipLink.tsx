'use client';

import type { MouseEvent, ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface SkipLinkProps {
  href?: string;
  label?: string;
  className?: string;
}

/**
 * 键盘用户的第一站：Tab 一次就能跳过整条导航。
 *
 * 原生片段跳转只改 hash / :target，不会把 focus 落进 <main>（activeElement 仍是 BODY）；
 * 对依赖焦点跟随的读屏用户来说像「按了没反应」。这里主动把焦点交给目标：
 * 目标没有 tabindex 时临时补 -1（不进入 Tab 序），再滚到它。
 */
export function SkipLink({
  href = '#main-content',
  label = '跳到主要内容',
  className,
}: SkipLinkProps): ReactNode {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>): void => {
    if (!href.startsWith('#')) {
      return;
    }

    const target = document.getElementById(href.slice(1));
    if (target === null) {
      return;
    }

    event.preventDefault();
    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
    }
    target.focus({ preventScroll: true });
    target.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
    window.history.replaceState(null, '', href);
  };

  return (
    <a
      href={href}
      onClick={handleClick}
      className={cn(
        'sr-only focus:not-sr-only',
        'focus:fixed focus:top-3 focus:left-3 focus:z-[100]',
        'focus:rounded-md focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-brand-fg',
        'focus:shadow-raised',
        className,
      )}
    >
      {label}
    </a>
  );
}
SkipLink.displayName = 'SkipLink';
