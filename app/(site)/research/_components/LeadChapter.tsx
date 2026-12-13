import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface LeadChapterProps {
  id: string;
  /** 章节号，例如 "01"。 */
  index: string;
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}

/**
 * 首章：和 `Section` 同一套视觉语言（编号 + 细线 + 衬线标题），但内边距更紧。
 *
 * 为什么需要它：`Section` 的 `tier` 档位最小也是 48–64px 的上下 padding，
 * 再叠 24px 内边距与 40px 标题外边距，一章还没出现内容就吃掉 240px。
 * 首页与每一卷的首屏实测都是这个原因变空的（审查报告 P1-3）。
 * 首章是「封面之后立刻要露出内容」的位置，所以它单独用一套紧凑间距；
 * 后面的章节仍然走 `Section`，节奏不变。
 */
export function LeadChapter({
  id,
  index,
  eyebrow,
  title,
  description,
  children,
  className,
}: LeadChapterProps): ReactNode {
  return (
    <section id={id} className={cn('scroll-mt-24 border-t border-line pt-5', className)}>
      <p className="flex items-center gap-3 eyebrow text-brand">
        <span className="label-num text-fg-subtle">{index}</span>
        <span aria-hidden="true" className="h-px w-6 bg-rule" />
        {eyebrow}
      </p>
      <h2 className="mt-2.5 font-serif text-3xl leading-[1.25] font-bold text-fg">{title}</h2>
      {description === undefined ? null : (
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-fg-muted">{description}</p>
      )}
      <div className="mt-6">{children}</div>
    </section>
  );
}
