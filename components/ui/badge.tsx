import type { ComponentProps, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from './cn';

export const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs leading-tight font-medium whitespace-nowrap transition-colors duration-fast',
  {
    variants: {
      variant: {
        default: 'border-line bg-surface-2 text-fg-muted',
        brand: 'border-brand/30 bg-brand-soft text-brand',
        accent: 'border-accent/30 bg-accent-soft text-accent',
        ok: 'border-line bg-surface-2 text-ok',
        warn: 'border-line bg-surface-2 text-warn',
        danger: 'border-line bg-surface-2 text-danger',
        outline: 'border-line-strong text-fg',
        // 编号、日期、哈希：等宽 + tabular。
        mono: 'border-line bg-surface-2 label-num text-fg-muted',
        // 朱砂印章：只给裁决与阴性结果。
        seal: 'seal-stamp',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export type BadgeProps = ComponentProps<'span'> & VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps): ReactNode {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
Badge.displayName = 'Badge';
