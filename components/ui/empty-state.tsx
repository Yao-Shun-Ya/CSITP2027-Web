import type { ReactNode } from 'react';
import { cn } from './cn';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps): ReactNode {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-line px-6 py-12 text-center',
        className,
      )}
    >
      {icon !== undefined ? (
        <div aria-hidden="true" className="text-fg-subtle">
          {icon}
        </div>
      ) : null}
      <p className="font-serif text-base font-semibold text-fg">{title}</p>
      {description !== undefined ? (
        <p className="max-w-md text-sm leading-relaxed text-fg-muted">{description}</p>
      ) : null}
      {action !== undefined ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
EmptyState.displayName = 'EmptyState';
