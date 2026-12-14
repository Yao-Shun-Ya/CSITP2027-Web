'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy, TriangleAlert } from 'lucide-react';
import { cn } from '@/components/ui/cn';

export interface CopyFieldProps {
  /** 要复制的原文（DOI 这类标识符要逐字复制，不做任何格式化）。 */
  value: string;
  /** 按钮的可读名称，例如「复制 DOI」。 */
  label: string;
  copiedLabel: string;
  failedLabel: string;
  /** 值本身的字号档：表格里用 sm，卡片里用 base。 */
  size?: 'sm' | 'base';
  className?: string;
}

type Status = 'idle' | 'copied' | 'failed';

const RESET_DELAY_MS = 2000;

/** navigator.clipboard 只在安全上下文可用；HTTP 站点必须留退路。 */
function fallbackCopy(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', 'true');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  document.body.removeChild(area);

  return copied;
}

/**
 * 标识符复制：DOI 是这一页最需要被逐字带走的东西。
 * 成功与失败都写进 aria-live，键盘与读屏用户拿到的是同一份反馈。
 */
export function CopyField({
  value,
  label,
  copiedLabel,
  failedLabel,
  size = 'sm',
  className,
}: CopyFieldProps): ReactNode {
  const [status, setStatus] = useState<Status>('idle');
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
      }
    },
    [],
  );

  const schedule = useCallback((next: Status): void => {
    setStatus(next);
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
    }
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setStatus('idle');
    }, RESET_DELAY_MS);
  }, []);

  const handleCopy = useCallback(async (): Promise<void> => {
    try {
      if (typeof navigator.clipboard?.writeText === 'function') {
        await navigator.clipboard.writeText(value);
        schedule('copied');
        return;
      }
    } catch {
      // 权限被拒或非安全上下文：落到 execCommand 退路。
    }
    schedule(fallbackCopy(value) ? 'copied' : 'failed');
  }, [schedule, value]);

  const Icon = status === 'copied' ? Check : status === 'failed' ? TriangleAlert : Copy;

  return (
    /*
     * relative：把下方 sr-only 状态节点的包含块留在单元格内。否则它按静态位置
     * 落到 inline-flex 末尾，包含块是带 transform 的 PageTransition、不在表格的
     * 滚动容器里，会像 V-3 那样把整页 scrollWidth 撑出视口。
     */
    <span className={cn('relative inline-flex min-w-0 items-center gap-2', className)}>
      <code
        className={cn(
          'min-w-0 font-mono break-all text-fg tabular',
          size === 'sm' ? 'text-xs' : 'text-base',
        )}
      >
        {value}
      </code>
      <button
        type="button"
        onClick={() => {
          void handleCopy();
        }}
        aria-label={label}
        className={cn(
          'inline-flex shrink-0 items-center gap-1 rounded-sm border border-line px-2 py-1 text-xs text-fg-muted',
          'transition-colors duration-fast ease-out hover:border-line-strong hover:text-fg',
          status === 'copied' && 'border-ok text-ok',
          status === 'failed' && 'border-danger text-danger',
        )}
      >
        <Icon className="size-3.5" aria-hidden="true" />
        {status === 'copied' ? copiedLabel : status === 'failed' ? failedLabel : label}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {status === 'idle' ? '' : status === 'copied' ? copiedLabel : failedLabel}
      </span>
    </span>
  );
}
CopyField.displayName = 'CopyField';
