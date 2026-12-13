'use client';

import type { ComponentProps, ReactNode } from 'react';
import { Dialog, VisuallyHidden } from 'radix-ui';
import { cn } from './cn';

export type DialogProps = ComponentProps<typeof Dialog.Root>;
export type DialogTriggerProps = ComponentProps<typeof Dialog.Trigger>;
export type DialogCloseProps = ComponentProps<typeof Dialog.Close>;

export function DialogRoot(props: DialogProps): ReactNode {
  return <Dialog.Root {...props} />;
}
DialogRoot.displayName = 'Dialog';
export { DialogRoot as Dialog };

export function DialogTrigger(props: DialogTriggerProps): ReactNode {
  return <Dialog.Trigger {...props} />;
}
DialogTrigger.displayName = 'DialogTrigger';

export function DialogClose(props: DialogCloseProps): ReactNode {
  return <Dialog.Close {...props} />;
}
DialogClose.displayName = 'DialogClose';

export type DialogOverlayProps = ComponentProps<typeof Dialog.Overlay>;

export function DialogOverlay({ className, ...props }: DialogOverlayProps): ReactNode {
  return (
    <Dialog.Overlay
      className={cn(
        'fixed inset-0 z-50 bg-overlay backdrop-blur-sm',
        'transition-opacity duration-base ease-out',
        'data-[state=closed]:opacity-0 data-[state=open]:opacity-100',
        className,
      )}
      {...props}
    />
  );
}
DialogOverlay.displayName = 'DialogOverlay';

export interface DialogContentProps extends ComponentProps<typeof Dialog.Content> {
  /** 必填：Radix 要求对话框必须有可访问名称。 */
  title: string;
  /** 省略时用标题复用为描述，保证 aria-describedby 始终有指向。 */
  description?: string;
  /** 纯容器型对话框（例如全屏抽屉）不需要可见标题。 */
  hideHeader?: boolean;
}

export function DialogContent({
  className,
  children,
  title,
  description,
  hideHeader = false,
  ...props
}: DialogContentProps): ReactNode {
  return (
    <Dialog.Portal>
      <DialogOverlay />
      <Dialog.Content
        className={cn(
          'fixed top-1/2 left-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2',
          // 不用 surface-card：全屏抽屉需要能覆盖圆角与边框，工具类在 twMerge 里无法被覆盖。
          'max-h-[85vh] overflow-y-auto rounded-lg border border-line bg-surface p-6 shadow-raised',
          'transition-[opacity,scale] duration-base ease-out',
          'data-[state=closed]:scale-95 data-[state=closed]:opacity-0',
          'data-[state=open]:scale-100 data-[state=open]:opacity-100',
          className,
        )}
        {...props}
      >
        {hideHeader ? (
          <VisuallyHidden.Root>
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Description>{description ?? title}</Dialog.Description>
          </VisuallyHidden.Root>
        ) : (
          <div className="mb-4 flex flex-col gap-1.5">
            <Dialog.Title className="font-serif text-lg font-semibold text-fg">{title}</Dialog.Title>
            <Dialog.Description className="text-sm text-fg-muted">
              {description ?? title}
            </Dialog.Description>
          </div>
        )}
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  );
}
DialogContent.displayName = 'DialogContent';

export type DialogTitleProps = ComponentProps<typeof Dialog.Title>;
export type DialogDescriptionProps = ComponentProps<typeof Dialog.Description>;

export function DialogTitle({ className, ...props }: DialogTitleProps): ReactNode {
  return (
    <Dialog.Title
      className={cn('font-serif text-lg leading-snug font-semibold text-fg', className)}
      {...props}
    />
  );
}
DialogTitle.displayName = 'DialogTitle';

export function DialogDescription({ className, ...props }: DialogDescriptionProps): ReactNode {
  return (
    <Dialog.Description className={cn('text-sm text-fg-muted', className)} {...props} />
  );
}
DialogDescription.displayName = 'DialogDescription';
