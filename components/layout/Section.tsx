import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export type SectionAlign = 'left' | 'center';
export type SectionTier = 'sm' | 'md' | 'lg';

export interface SectionProps {
  children: ReactNode;
  id?: string;
  eyebrow?: string;
  title?: string;
  description?: string;
  align?: SectionAlign;
  /** 间距档：lg 用于全页最重要的区块，sm 用于次要补充。默认 md。 */
  tier?: SectionTier;
  /** 章节编号，例如 "01"。给读者一个可以口头引用的锚点。 */
  index?: string;
  /**
   * 标题的语义层级，默认 `h2`。
   *
   * 什么时候传 `h1`：当这一卷的封面（`DossierCover`）用 `titleTakenByFirstSection`
   * 把大标题让给正文时，正文第一节必须自己承担页面唯一的 h1 ——
   * 否则整页没有 h1，标题层级断在 h2 上，是无障碍与 SEO 的双重缺陷。
   */
  titleAs?: 'h1' | 'h2' | 'h3';
  className?: string;
}

const TIER_CLASS: Record<SectionTier, string> = {
  sm: 'section-sm',
  md: 'section-md',
  lg: 'section-lg',
};

/**
 * 章节：细线 + 编号 + 标题 + 一句说明。
 * 区块之间靠「编号 + 细线 + 间距档」区分，而不是靠又一张卡片。
 * 间距分三档，全站不再一刀切。
 */
export function Section({
  children,
  id,
  eyebrow,
  title,
  description,
  align = 'left',
  tier = 'md',
  index,
  titleAs = 'h2',
  className,
}: SectionProps): ReactNode {
  const centered = align === 'center';
  const TitleTag = titleAs;

  return (
    <section id={id} className={cn('scroll-mt-24', TIER_CLASS[tier], className)}>
      {eyebrow !== undefined || title !== undefined || description !== undefined ? (
        <header
          className={cn(
            'group mb-10 flex flex-col gap-3 border-t border-line pt-6 transition-colors duration-base hover:border-brand',
            centered && 'mx-auto max-w-2xl text-center',
          )}
        >
          {eyebrow !== undefined || index !== undefined ? (
            <p className={cn('flex items-center gap-3 eyebrow text-brand', centered && 'justify-center')}>
              {index === undefined ? null : (
                <span className="label-num text-fg-subtle transition-colors duration-base group-hover:text-brand">
                  {index}
                </span>
              )}
              {index !== undefined && eyebrow !== undefined ? (
                <span aria-hidden="true" className="h-px w-6 bg-rule" />
              ) : null}
              {eyebrow}
            </p>
          ) : null}
          {title !== undefined ? (
            <TitleTag
              className={cn(
                'font-serif leading-[1.25] font-bold text-fg',
                titleAs === 'h1' ? 'text-4xl' : titleAs === 'h3' ? 'text-2xl' : 'text-3xl',
              )}
            >
              {title}
            </TitleTag>
          ) : null}
          {description !== undefined ? (
            <p className="max-w-2xl text-base leading-relaxed text-fg-muted">{description}</p>
          ) : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}
Section.displayName = 'Section';
