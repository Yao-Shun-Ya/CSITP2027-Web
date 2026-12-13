import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export type StampTone = 'pass' | 'fail' | 'negative' | 'info' | 'neutral';

export interface StampProps {
  label: string;
  /** 编号或代码（等宽），例如 C1 / PASS。 */
  code?: string;
  tone?: StampTone;
  className?: string;
}

const TONE_CLASS: Record<StampTone, string> = {
  pass: 'text-ok',
  fail: 'text-accent',
  negative: 'text-accent',
  info: 'text-brand',
  neutral: 'text-fg-muted',
};

/**
 * 裁决章：审计动作的视觉落点。
 * 只在「有结论要盖」的地方用——验证一致/不一致、预注册判据、阴性结果。
 * 不用它做装饰，也不用它代替普通标签。
 */
export function Stamp({ label, code, tone = 'neutral', className }: StampProps): ReactNode {
  return (
    <span className={cn('seal-stamp seal-stamp-interactive', TONE_CLASS[tone], className)}>
      {code === undefined ? null : <span className="label-num">{code}</span>}
      <span>{label}</span>
    </span>
  );
}
Stamp.displayName = 'Stamp';
