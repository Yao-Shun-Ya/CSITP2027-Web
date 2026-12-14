import type { ComponentProps, ReactNode } from 'react';
import { cn } from './cn';

export type InputProps = ComponentProps<'input'>;

export function Input({ className, type = 'text', ...props }: InputProps): ReactNode {
  return (
    <input
      type={type}
      className={cn(
        'flex h-10 w-full rounded-md border border-line bg-bg-elevated px-3 py-2 text-sm text-fg',
        'placeholder:text-fg-subtle',
        'transition-[border-color,box-shadow] duration-fast ease-out',
        'focus-visible:border-brand',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/30',
        className,
      )}
      {...props}
    />
  );
}
Input.displayName = 'Input';
