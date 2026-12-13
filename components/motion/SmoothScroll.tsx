'use client';

// 平滑滚动本身由 globals.css 的 scroll-behavior: smooth 承担，
// 这里不引入 Lenis 之类的运行时：锚点跳转只需要处理固定顶栏的偏移。
import { useEffect, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useReducedMotion } from 'motion/react';
import { cn } from '@/components/ui/cn';

/** 固定顶栏高度 + 一点呼吸空间；锚点落点不能被顶栏盖住。 */
const DEFAULT_HEADER_OFFSET = 88;

export interface AnchorLinkProps {
  href: string;
  children: ReactNode;
  className?: string;
  offset?: number;
}

export function AnchorLink({
  href,
  children,
  className,
  offset = DEFAULT_HEADER_OFFSET,
}: AnchorLinkProps): ReactNode {
  const reduced = useReducedMotion() === true;

  const handleClick = (event: ReactMouseEvent<HTMLAnchorElement>): void => {
    const hashIndex = href.indexOf('#');
    if (hashIndex === -1) {
      return;
    }
    const id = href.slice(hashIndex + 1);
    if (id.length === 0) {
      return;
    }
    const target = document.getElementById(id);
    if (target === null) {
      return;
    }

    event.preventDefault();
    const top = target.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
    window.history.replaceState(null, '', href);

    // 焦点跟着视口走，键盘用户不会"跳了但焦点还在原地"。
    if (!target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex', '-1');
    }
    target.focus({ preventScroll: true });
  };

  return (
    <a href={href} onClick={handleClick} className={cn('scroll-mt-24', className)}>
      {children}
    </a>
  );
}
AnchorLink.displayName = 'AnchorLink';

/** 路由切换回顶部；带 hash 的地址交给浏览器自己滚到锚点。 */
export function ScrollToTop(): null {
  const pathname = usePathname();

  useEffect(() => {
    if (window.location.hash.length > 1) {
      return;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
}
ScrollToTop.displayName = 'ScrollToTop';
