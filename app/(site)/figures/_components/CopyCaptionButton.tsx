'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy, TriangleAlert } from 'lucide-react';
import { cn } from '@/components/ui/cn';

export interface CopyCaptionButtonProps {
  /** 要写入剪贴板的完整图注文本。 */
  text: string;
  label: string;
  copiedLabel: string;
  failedLabel: string;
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
 * 图注复制：学术引用场景里，读者要的是「能直接粘进参考文献的那一段」。
 * 成功与失败都进 aria-live，键盘与读屏用户同样能得到反馈。
 */
export function CopyCaptionButton({
  text,
  label,
  copiedLabel,
  failedLabel,
  className,
}: CopyCaptionButtonProps): ReactNode {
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
        await navigator.clipboard.writeText(text);
        schedule('copied');
        return;
      }
    } catch {
      // 权限被拒或非安全上下文：落到 execCommand 退路。
    }
    schedule(fallbackCopy(text) ? 'copied' : 'failed');
  }, [schedule, text]);

  const Icon = status === 'copied' ? Check : status === 'failed' ? TriangleAlert : Copy;
  const shown = status === 'copied' ? copiedLabel : status === 'failed' ? failedLabel : label;

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={() => {
          void handleCopy();
        }}
        aria-label={label}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-sm border border-line px-2 py-1 text-xs text-fg-muted',
          'transition-colors duration-fast ease-out hover:border-line-strong hover:text-fg',
          'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
          status === 'copied' && 'border-ok text-ok',
          status === 'failed' && 'border-danger text-danger',
          className,
        )}
      >
        <Icon className="size-3.5" aria-hidden="true" />
        {shown}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {status === 'idle' ? '' : shown}
      </span>
    </span>
  );
}
CopyCaptionButton.displayName = 'CopyCaptionButton';
