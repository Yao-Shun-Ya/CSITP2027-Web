'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ExternalLink, Settings2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/components/ui/cn';
import { LogoMark } from '@/components/art/LogoMark';
import { ThemeToggle } from './ThemeToggle';
import { LanguageToggle } from './LanguageToggle';

export interface SiteHeaderNavItem {
  href: string;
  label: string;
}

export interface SiteHeaderProps {
  nav: SiteHeaderNavItem[];
  githubHref: string;
  githubLabel?: string;
  brandLabel?: string;
}

const SCROLL_THRESHOLD = 8;

function subscribeScroll(onChange: () => void): () => void {
  window.addEventListener('scroll', onChange, { passive: true });
  return () => {
    window.removeEventListener('scroll', onChange);
  };
}

function getScrolledSnapshot(): boolean {
  return window.scrollY > SCROLL_THRESHOLD;
}

function getScrolledServerSnapshot(): boolean {
  return false;
}

function isActivePath(pathname: string, href: string): boolean {
  if (href === '/') {
    return pathname === '/';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * 顶栏：只放「主导航 5 项 + 设置 + GitHub」六个可见元素。
 *
 * 旧版把 12 个链接挤在一行，间距 2px，960px 就开始挤压——那是「把目录当导航」。
 * 其余 7 卷在右缘骑缝章与全站地图里，页脚保留完整目录。
 * 语言与主题合并进「设置」：它们是偏好，不是导航。
 */
export function SiteHeader({
  nav,
  githubHref,
  githubLabel,
  brandLabel = 'CSITP2027',
}: SiteHeaderProps): ReactNode {
  const { t } = useI18n();
  const pathname = usePathname();
  const scrolled = useSyncExternalStore(subscribeScroll, getScrolledSnapshot, getScrolledServerSnapshot);

  return (
    <header
      data-print-hidden="true"
      className={cn(
        'fixed inset-x-0 top-0 z-40',
        'transition-[border-color,background-color] duration-base ease-out',
        scrolled ? 'border-b border-line bg-glass backdrop-blur' : 'border-b border-transparent',
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-[96rem] items-center gap-6 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none"
        >
          <LogoMark className="size-7 text-brand" />
          <span className="label-num font-semibold text-fg">{brandLabel}</span>
        </Link>

        <nav aria-label={t('nav.menu')} className="hidden min-w-0 flex-1 md:flex">
          <ul className="flex items-center gap-6">
            {nav.map((item) => {
              const active = isActivePath(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'tick-hover group relative inline-flex h-9 items-center text-sm whitespace-nowrap',
                      'transition-colors duration-fast ease-out',
                      'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
                      active ? 'text-fg' : 'text-fg-muted hover:text-brand',
                    )}
                  >
                    {item.label}
                    {active ? (
                      <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-brand shadow-[0_0_10px_var(--brand)]" />
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
          <details className="relative">
            <summary
              className={cn(
                'pressable inline-flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-md border border-line px-2.5 text-fg-muted',
                'transition-colors duration-fast ease-out hover:border-line-strong hover:text-fg',
                'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
                '[&::-webkit-details-marker]:hidden',
                '[@media(pointer:coarse)]:min-h-11',
              )}
            >
              <Settings2 className="size-4" aria-hidden="true" />
              <span className="eyebrow">{t('nav.settings')}</span>
            </summary>
            <div className="absolute right-0 z-50 mt-2 flex items-center gap-2 rounded-lg border border-line bg-surface p-2 shadow-raised">
              <LanguageToggle />
              <ThemeToggle label={t('a11y.toggleTheme')} />
            </div>
          </details>

          <a
            href={githubHref}
            target="_blank"
            rel="noreferrer noopener"
            aria-label={githubLabel ?? t('a11y.externalLink')}
            className={cn(
              'pressable inline-flex size-9 items-center justify-center rounded-md border border-line text-fg-muted',
              'transition-colors duration-fast ease-out hover:border-line-strong hover:text-fg',
              'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
              '[@media(pointer:coarse)]:size-11',
            )}
          >
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </header>
  );
}
SiteHeader.displayName = 'SiteHeader';
