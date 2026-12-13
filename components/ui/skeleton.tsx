import type { ComponentProps, ReactNode } from 'react';
import { cn } from './cn';

export type SkeletonProps = ComponentProps<'div'>;

export function Skeleton({ className, ...props }: SkeletonProps): ReactNode {
  return (
    <div
      aria-hidden="true"
      className={cn('rounded-sm border border-line bg-surface-2', className)}
      {...props}
    />
  );
}
Skeleton.displayName = 'Skeleton';
