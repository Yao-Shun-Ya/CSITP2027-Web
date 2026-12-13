'use client';

import type { ComponentProps, ReactNode } from 'react';
import { ScrollArea } from 'radix-ui';
import { cn } from './cn';

export type ScrollAreaProps = ComponentProps<typeof ScrollArea.Root>;
export type ScrollAreaViewportProps = ComponentProps<typeof ScrollArea.Viewport>;
export type ScrollAreaScrollbarProps = ComponentProps<typeof ScrollArea.Scrollbar>;
export type ScrollAreaThumbProps = ComponentProps<typeof ScrollArea.Thumb>;

export function ScrollAreaRoot({ className, children, ...props }: ScrollAreaProps): ReactNode {
  return (
    <ScrollArea.Root className={cn('relative overflow-hidden', className)} {...props}>
      <ScrollArea.Viewport className="size-full rounded-[inherit] focus-visible:outline-none">
        {children}
      </ScrollArea.Viewport>
      <ScrollArea.Scrollbar
        orientation="vertical"
        className="flex w-2 touch-none p-px transition-colors duration-fast select-none"
      >
        <ScrollArea.Thumb className="relative flex-1 rounded-full bg-line-strong" />
      </ScrollArea.Scrollbar>
      <ScrollArea.Scrollbar
        orientation="horizontal"
        className="flex h-2 flex-col touch-none p-px transition-colors duration-fast select-none"
      >
        <ScrollArea.Thumb className="relative flex-1 rounded-full bg-line-strong" />
      </ScrollArea.Scrollbar>
      <ScrollArea.Corner />
    </ScrollArea.Root>
  );
}
ScrollAreaRoot.displayName = 'ScrollArea';

export function ScrollAreaViewport({ className, ...props }: ScrollAreaViewportProps): ReactNode {
  return (
    <ScrollArea.Viewport
      className={cn('size-full rounded-[inherit] focus-visible:outline-none', className)}
      {...props}
    />
  );
}
ScrollAreaViewport.displayName = 'ScrollAreaViewport';

export function ScrollAreaScrollbar({ className, ...props }: ScrollAreaScrollbarProps): ReactNode {
  return (
    <ScrollArea.Scrollbar
      className={cn(
        'flex touch-none p-px transition-colors duration-fast select-none',
        props.orientation === 'horizontal' ? 'h-2 flex-col' : 'w-2',
        className,
      )}
      {...props}
    />
  );
}
ScrollAreaScrollbar.displayName = 'ScrollAreaScrollbar';

export function ScrollAreaThumb({ className, ...props }: ScrollAreaThumbProps): ReactNode {
  return (
    <ScrollArea.Thumb className={cn('relative flex-1 rounded-full bg-line-strong', className)} {...props} />
  );
}
ScrollAreaThumb.displayName = 'ScrollAreaThumb';

export { ScrollAreaRoot as ScrollArea };
