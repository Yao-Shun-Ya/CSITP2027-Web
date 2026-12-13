import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/components/ui/cn';
import { claimContext, formatClaim, getClaim, type ClaimId } from '@/lib/claims';
import type { Locale } from '@/lib/i18n/config';

interface ClaimProps {
  id: ClaimId;
  locale: Locale;
  className?: string;
}

interface ClaimSourceProps {
  id: ClaimId;
  locale: Locale;
  className?: string;
}

/**
 * 数字与口径的唯一渲染出口：页面里不写任何数字字面量，全部经这里从 claims.json 取。
 * 存在的意义不是「格式化」，而是让每个对外数字都必然带上它的 label 与 context。
 */
export function ClaimValue({ id, locale, className }: ClaimProps): ReactNode {
  return (
    <span className={cn('font-mono tabular', className)} title={claimContext(id, locale)}>
      {formatClaim(id, locale)}
    </span>
  );
}

export function ClaimContext({ id, locale, className }: ClaimProps): ReactNode {
  return <span className={className}>{claimContext(id, locale)}</span>;
}

export function ClaimLabel({ id, locale, className }: ClaimProps): ReactNode {
  return <span className={className}>{getClaim(id, locale).label[locale]}</span>;
}

export function ClaimSource({ id, locale, className }: ClaimSourceProps): ReactNode {
  return <span className={cn('font-mono text-xs text-fg-subtle', className)}>{getClaim(id, locale).source}</span>;
}

/** 禁止用法：把「这个数字不能这样写」和数字放在同一处，避免被单独引用时走样。 */
export function ClaimForbidden({ id, locale, className }: ClaimSourceProps): ReactNode {
  const forbidden = getClaim(id, locale).forbidden;

  if (forbidden.length === 0) {
    return null;
  }

  return (
    <span className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {forbidden.map((word) => (
        <Badge key={word} variant="danger">
          禁写：{word}
        </Badge>
      ))}
    </span>
  );
}
