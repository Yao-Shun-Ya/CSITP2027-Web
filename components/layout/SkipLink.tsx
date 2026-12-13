import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface SkipLinkProps {
  href?: string;
  label?: string;
  className?: string;
}

/** 键盘用户的第一站：Tab 一次就能跳过整条导航。 */
export function SkipLink({
  href = '#main-content',
  label = '跳到主要内容',
  className,
}: SkipLinkProps): ReactNode {
  return (
    <a
      href={href}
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
