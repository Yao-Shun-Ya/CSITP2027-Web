import type { ComponentProps, ReactNode } from 'react';
import { cn } from './cn';

export type KbdProps = ComponentProps<'kbd'>;

export function Kbd({ className, ...props }: KbdProps): ReactNode {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-line-strong bg-surface-2 px-1.5',
        'label-num leading-none font-medium text-fg-muted',
        'shadow-[inset_0_-1px_0_var(--line-strong)]',
        className,
      )}
      {...props}
    />
  );
}
Kbd.displayName = 'Kbd';
