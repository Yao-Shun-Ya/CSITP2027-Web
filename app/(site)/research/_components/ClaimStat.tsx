import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';
import { getClaim, type ClaimId } from '@/lib/claims';
import type { Locale } from '@/lib/i18n/config';

export type ClaimTone = 'fg' | 'accent' | 'warn' | 'danger';
export type ClaimSize = 'sm' | 'md' | 'lg';

const TONE_CLASS: Record<ClaimTone, string> = {
  fg: 'text-fg',
  accent: 'text-accent',
  warn: 'text-warn',
  danger: 'text-danger',
};

const SIZE_CLASS: Record<ClaimSize, { value: string; unit: string }> = {
  sm: { value: 'text-base', unit: 'text-xs' },
  md: { value: 'text-2xl', unit: 'text-xs' },
  lg: { value: 'text-3xl', unit: 'text-sm' },
};

export interface ClaimNumberProps {
  id: ClaimId;
  locale: Locale;
  tone?: ClaimTone;
  size?: ClaimSize;
  className?: string;
}

/**
 * 数字与单位分开排：数字走 `label-num`（等宽 + tabular-nums），单位降一档字号。
 *
 * 为什么不直接用 `formatClaim()` 的整串：那会把单位塞进同一个 text 节点，
 * 于是「衬线/等宽数字 + 同字号单位」混排——审查报告 P2-1 点名的正是这处。
 * 口径仍然只从 `lib/claims` 取，组件里没有任何数字字面量。
 */
export function ClaimNumber({
  id,
  locale,
  tone = 'fg',
  size = 'md',
  className,
}: ClaimNumberProps): ReactNode {
  const claim = getClaim(id, locale);
  const unit = claim.unitLabel[locale];
  const scale = SIZE_CLASS[size];

  return (
    <span className={cn('inline-flex flex-wrap items-baseline gap-x-1.5', className)}>
      <span className={cn('label-num font-semibold', scale.value, TONE_CLASS[tone])}>
        {claim.display}
      </span>
      {unit.length === 0 ? null : (
        <span className={cn(scale.unit, 'text-fg-muted')}>{unit}</span>
      )}
    </span>
  );
}

export interface StatCellProps {
  label: string;
  note?: string;
  children: ReactNode;
  className?: string;
}

/**
 * 指标格：只用一条上细线分组，不做卡片。
 * 区块之间的区分靠「编号 + 细线 + 间距」，不靠再叠一层容器。
 */
export function StatCell({ label, note, children, className }: StatCellProps): ReactNode {
  return (
    <div className={cn('flex flex-col gap-1.5 border-t border-line pt-3', className)}>
      <span className="eyebrow text-fg-subtle">{label}</span>
      {children}
      {note === undefined ? null : (
        <p className="text-xs leading-relaxed text-fg-muted">{note}</p>
      )}
    </div>
  );
}

export interface ClaimStatProps extends Omit<ClaimNumberProps, 'className'> {
  /** 覆盖 claims.json 里的 label；不传就用 claim 自己的 label。 */
  label?: string;
  note?: string;
  className?: string;
}

export function ClaimStat({
  id,
  locale,
  tone,
  size,
  label,
  note,
  className,
}: ClaimStatProps): ReactNode {
  const claim = getClaim(id, locale);

  return (
    <StatCell label={label ?? claim.label[locale]} note={note} className={className}>
      <ClaimNumber id={id} locale={locale} tone={tone} size={size} />
    </StatCell>
  );
}
