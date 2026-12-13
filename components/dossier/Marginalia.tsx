import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface MarginaliaProps {
  title: string;
  children: ReactNode;
  className?: string;
}

export interface MarginalNoteProps {
  term: string;
  children: ReactNode;
  className?: string;
}

/**
 * 边注栏：口径、来源、禁止用法永远在场。
 * 它是「数字不能脱离口径被引用」这条命题的版式化——读者不需要点开什么才能看到口径。
 */
export function Marginalia({ title, children, className }: MarginaliaProps): ReactNode {
  return (
    <aside className={cn('surface-paper p-4 sm:p-5', className)}>
      <h3 className="eyebrow text-fg-subtle">{title}</h3>
      <dl className="mt-4 flex flex-col gap-4">{children}</dl>
    </aside>
  );
}
Marginalia.displayName = 'Marginalia';

export function MarginalNote({ term, children, className }: MarginalNoteProps): ReactNode {
  return (
    <div
      className={cn(
        'group flex flex-col gap-1 border-t border-line pt-3 transition-colors duration-fast first:border-t-0 first:pt-0 hover:border-line-strong',
        className,
      )}
    >
      <dt className="eyebrow text-fg-subtle transition-colors duration-fast group-hover:text-brand">{term}</dt>
      <dd className="text-sm leading-relaxed text-fg-muted">{children}</dd>
    </div>
  );
}
MarginalNote.displayName = 'MarginalNote';
