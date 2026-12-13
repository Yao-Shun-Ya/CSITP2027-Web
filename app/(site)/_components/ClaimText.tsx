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
 *
 * 什么时候用这几个组件：
 * - `ClaimValue`：正文、表格、图注里**任何一个**对外数字。它自带 title=口径，鼠标悬停可读；
 * - `ClaimContext`：紧挨着数字、或汇总区里说明「这个数怎么数出来的」的一句口径；
 * - `ClaimLabel`：指标名本身也来自 claims（保证同一条 claim 的名称全站只有一份写法）；
 * - `ClaimSource`：需要给出处的地方（图表下方、口径页、附录），小字等宽最合适；
 * - `ClaimForbidden`：口径专页与说明区，把「这个数字不能这样写」和数字放在同一处。
 *
 * 什么时候别用：装饰性编号（卷号、章节号）与用户输入/API 返回的运行期数字（在线人数、留言数）
 * 不是对外口径，直接渲染即可——把它们塞进 claims 会让单一源变成杂物间。
 */
export function ClaimValue({ id, locale, className }: ClaimProps): ReactNode {
  return (
    <span className={cn('font-mono tabular', className)} title={claimContext(id, locale)}>
      {formatClaim(id, locale)}
    </span>
  );
}

/** 一句口径：解释这个数怎么数出来的。放在数字旁边，别放进 tooltip 里当唯一出口。 */
export function ClaimContext({ id, locale, className }: ClaimProps): ReactNode {
  return <span className={className}>{claimContext(id, locale)}</span>;
}

/** claim 的名称（指标名）：保证同一指标的叫法全站只有一份。 */
export function ClaimLabel({ id, locale, className }: ClaimProps): ReactNode {
  return <span className={className}>{getClaim(id, locale).label[locale]}</span>;
}

/** 出处：图表下方、附录、口径页的灰小字。 */
export function ClaimSource({ id, locale, className }: ClaimSourceProps): ReactNode {
  return <span className={cn('font-mono text-xs text-fg-subtle', className)}>{getClaim(id, locale).source}</span>;
}

/** 禁写清单：把「这个数字不能这样写」与数字放在同一处，避免被单独引用时走样。 */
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
