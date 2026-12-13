import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';
import { Stamp } from './Stamp';

export interface NegativePlateProps {
  title: string;
  /** 印章上的字，默认「按原样公开」。 */
  stamp?: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

/**
 * 负片：阴性结果的专用容器。
 * 「阴性」在医学里是 negative，在影像里是负片——这块深色片基就是这对双关的落点。
 * 不用 CSS invert：反相会把图片与对比度一起弄坏，这里只是把内容放到片基上。
 */
export function NegativePlate({
  title,
  stamp = '按原样公开',
  description,
  children,
  className,
}: NegativePlateProps): ReactNode {
  return (
    <section className={cn('surface-film grain relative overflow-hidden p-6 sm:p-8', className)}>
      <div
        aria-hidden="true"
        className="ambient-breathe pointer-events-none absolute -top-24 -right-24 size-96 rounded-full"
        style={{ backgroundImage: 'radial-gradient(circle, var(--accent) 0%, transparent 70%)', opacity: 0.22 }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'repeating-linear-gradient(90deg, transparent 0, transparent 23px, var(--film-line) 23px, var(--film-line) 24px)',
        }}
      />
      <header className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h3 className="font-serif text-xl leading-[1.3] font-bold text-film-fg">{title}</h3>
          {description === undefined ? null : (
            <p className="max-w-2xl text-sm leading-relaxed text-film-fg-muted">{description}</p>
          )}
        </div>
        <Stamp label={stamp} tone="negative" className="shrink-0" />
      </header>
      <div className="relative mt-6 flex flex-col gap-4">{children}</div>
    </section>
  );
}
NegativePlate.displayName = 'NegativePlate';
