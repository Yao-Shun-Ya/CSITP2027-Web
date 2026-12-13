import type { ComponentProps, ReactNode } from 'react';
import { Label as LabelPrimitive } from 'radix-ui';
import { cn } from './cn';

export type LabelProps = ComponentProps<typeof LabelPrimitive.Root>;

export function Label({ className, ...props }: LabelProps): ReactNode {
  return (
    <LabelPrimitive.Root
      className={cn(
        'text-sm leading-none font-medium text-fg select-none',
        'peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
        className,
      )}
      {...props}
    />
  );
}
Label.displayName = 'Label';
