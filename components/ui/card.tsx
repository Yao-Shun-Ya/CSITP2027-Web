import type { ComponentProps, ReactNode } from 'react';
import { cn } from './cn';

export type CardVariant = 'card' | 'paper' | 'film' | 'plain';

export interface CardProps extends ComponentProps<'div'> {
  /** 卡片本身可点击时开启：抬起 + 加深阴影，暗示"这是一块可交互的面"。 */
  interactive?: boolean;
  /**
   * card  灯箱上的普通面（默认）
   * paper 档案纸：清单、回执单、边注
   * film  片基：影像、负片、胶片条
   * plain 无框：只保留内容，靠线与留白分组
   */
  variant?: CardVariant;
}

const VARIANT_CLASS: Record<CardVariant, string> = {
  card: 'surface-card',
  paper: 'surface-paper',
  film: 'surface-film',
  plain: '',
};

export function Card({
  className,
  interactive = false,
  variant = 'card',
  ...props
}: CardProps): ReactNode {
  return (
    <div
      className={cn(
        VARIANT_CLASS[variant],
        'transition-[transform,box-shadow,border-color] duration-base ease-out',
        interactive &&
          'spotlight hover:-translate-y-px hover:border-line-strong hover:shadow-raised',
        className,
      )}
      {...props}
    />
  );
}
Card.displayName = 'Card';

export type CardHeaderProps = ComponentProps<'div'>;

export function CardHeader({ className, ...props }: CardHeaderProps): ReactNode {
  return <div className={cn('flex flex-col gap-1.5 p-5', className)} {...props} />;
}
CardHeader.displayName = 'CardHeader';

export type CardTitleProps = ComponentProps<'h3'>;

export function CardTitle({ className, ...props }: CardTitleProps): ReactNode {
  return (
    <h3
      className={cn('font-serif text-lg leading-[1.3] font-semibold text-fg', className)}
      {...props}
    />
  );
}
CardTitle.displayName = 'CardTitle';

export type CardDescriptionProps = ComponentProps<'p'>;

export function CardDescription({ className, ...props }: CardDescriptionProps): ReactNode {
  return <p className={cn('text-sm leading-relaxed text-fg-muted', className)} {...props} />;
}
CardDescription.displayName = 'CardDescription';

export type CardContentProps = ComponentProps<'div'>;

export function CardContent({ className, ...props }: CardContentProps): ReactNode {
  return <div className={cn('px-5 pb-5', className)} {...props} />;
}
CardContent.displayName = 'CardContent';

export type CardFooterProps = ComponentProps<'div'>;

export function CardFooter({ className, ...props }: CardFooterProps): ReactNode {
  return (
    <div className={cn('flex items-center gap-3 border-t border-line px-5 py-3', className)} {...props} />
  );
}
CardFooter.displayName = 'CardFooter';
