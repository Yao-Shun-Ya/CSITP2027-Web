import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface ThesisBandProps {
  /** 小标签，默认「本页结论」。 */
  term?: string;
  /** 一句话结论，控制在 30 字以内，让评审 5 秒抓住要点。 */
  children: ReactNode;
  className?: string;
}

/**
 * 页顶结论条：先结论，后证据。
 *
 * 它解决的问题很具体：这一卷的封面要交代「读完得到什么 / 适合谁 / 要多久」，
 * 于是首屏上半屏全是元信息。把结论压成一行放在封面下方，读者在滚动之前
 * 就能知道这页要证明什么，而不必先读完封面再读第一节标题。
 */
export function ThesisBand({ term = '本页结论', children, className }: ThesisBandProps): ReactNode {
  return (
    <div className={cn('border-l-2 border-brand pl-4 sm:pl-5', className)}>
      <p className="eyebrow text-brand">{term}</p>
      <p className="mt-2 max-w-3xl font-serif text-xl leading-[1.5] font-semibold text-fg">
        {children}
      </p>
    </div>
  );
}
