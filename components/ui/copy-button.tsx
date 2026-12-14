'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Copy } from 'lucide-react';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from './cn';

export interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
}

type CopyStatus = 'idle' | 'copied' | 'failed';

const RESET_DELAY_MS = 1600;

/** navigator.clipboard 只在安全上下文可用，HTTP 站点必须留退路。 */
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

export function CopyButton({ value, label = '复制', className }: CopyButtonProps): ReactNode {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const reduced = useReducedMotion() === true;
  const timer = useRef<number | null>(null);
  const { t } = useI18n();
  /** 成功/失败都要有非视觉反馈：图标变化对读屏不可见。 */
  const announcement = status === 'copied' ? t('common.copied') : status === 'failed' ? t('common.copyFailed') : '';

  useEffect(
    () => () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
      }
    },
    [],
  );

  const schedule = useCallback((next: CopyStatus): void => {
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

  return (
    <>
      <button
        type="button"
        onClick={() => {
          void handleCopy();
        }}
        aria-label={label}
        data-status={status}
        className={cn(
          'inline-flex size-8 items-center justify-center rounded-md border border-line bg-surface-2 text-fg-muted',
          'transition-colors duration-fast ease-out hover:bg-surface-3 hover:text-fg',
          'data-[status=copied]:border-ok data-[status=copied]:text-ok',
          'data-[status=failed]:border-danger data-[status=failed]:text-danger',
          className,
        )}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={status === 'copied' ? 'copied' : 'idle'}
            initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
            transition={reduced ? { duration: 0 } : { duration: 0.16, ease: 'easeOut' }}
          >
            {status === 'copied' ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          </motion.span>
        </AnimatePresence>
      </button>
      {/* 与 CopyCaptionButton / CopyField 同款：成功与失败都进 polite live region。 */}
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </>
  );
}
CopyButton.displayName = 'CopyButton';
