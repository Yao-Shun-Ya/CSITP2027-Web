'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Switch } from 'radix-ui';
import { cn } from './cn';

export type SwitchProps = ComponentProps<typeof Switch.Root>;

export function SwitchRoot({ className, ...props }: SwitchProps): ReactNode {
  return (
    <Switch.Root
      className={cn(
        'peer inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-line bg-surface-3',
        'transition-colors duration-fast ease-out',
        'data-[state=checked]:border-brand data-[state=checked]:bg-brand',
        'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bg focus-visible:outline-none',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}
SwitchRoot.displayName = 'Switch';

export type SwitchThumbProps = ComponentProps<typeof Switch.Thumb>;

export function SwitchThumb({ className, ...props }: SwitchThumbProps): ReactNode {
  return (
    <Switch.Thumb
      className={cn(
        'pointer-events-none block size-4 rounded-full bg-bg shadow-card',
        'transition-transform duration-fast ease-snappy',
        'data-[state=checked]:translate-x-4 data-[state=unchecked]:translate-x-0.5',
        className,
      )}
      {...props}
    />
  );
}
SwitchThumb.displayName = 'SwitchThumb';

export { SwitchRoot as Switch };
