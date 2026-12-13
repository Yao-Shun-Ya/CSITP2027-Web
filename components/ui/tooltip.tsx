'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Tooltip } from 'radix-ui';
import { cn } from './cn';

export type TooltipProviderProps = ComponentProps<typeof Tooltip.Provider>;
export type TooltipRootProps = ComponentProps<typeof Tooltip.Root>;
export type TooltipTriggerProps = ComponentProps<typeof Tooltip.Trigger>;

export function TooltipProvider({ delayDuration = 180, ...props }: TooltipProviderProps): ReactNode {
  return <Tooltip.Provider delayDuration={delayDuration} {...props} />;
}
TooltipProvider.displayName = 'TooltipProvider';

export function TooltipRoot(props: TooltipRootProps): ReactNode {
  return <Tooltip.Root {...props} />;
}
TooltipRoot.displayName = 'Tooltip';

export function TooltipTrigger(props: TooltipTriggerProps): ReactNode {
  return <Tooltip.Trigger {...props} />;
}
TooltipTrigger.displayName = 'TooltipTrigger';

export type TooltipContentProps = ComponentProps<typeof Tooltip.Content>;

export function TooltipContent({ className, sideOffset = 8, children, ...props }: TooltipContentProps): ReactNode {
  return (
    <Tooltip.Portal>
      <Tooltip.Content
        sideOffset={sideOffset}
        className={cn(
          'z-50 max-w-72 rounded-md border border-line bg-bg-elevated px-2.5 py-1.5 text-xs text-fg shadow-raised',
          'transition-[opacity,transform] duration-fast ease-out',
          'data-[state=closed]:scale-95 data-[state=closed]:opacity-0',
          'data-[state=delayed-open]:scale-100 data-[state=instant-open]:scale-100',
          className,
        )}
        {...props}
      >
        {children}
        <Tooltip.Arrow className="fill-bg-elevated" />
      </Tooltip.Content>
    </Tooltip.Portal>
  );
}
TooltipContent.displayName = 'TooltipContent';
