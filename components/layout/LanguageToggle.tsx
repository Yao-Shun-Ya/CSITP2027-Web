'use client';

import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Languages } from 'lucide-react';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/components/ui/cn';

export interface LanguageToggleProps {
  className?: string;
  label?: string;
}

/**
 * 切换语言：provider 写 cookie（csitp-lang），router.refresh() 让服务端按新 cookie 重渲染，
 * 这样服务端组件里的文案与数字口径一起换掉，而不是只换客户端状态。
 */
export function LanguageToggle({ className, label }: LanguageToggleProps): ReactNode {
  const { locale, setLocale, t } = useI18n();
  const router = useRouter();
  const next = locale === 'zh' ? 'en' : 'zh';

  const handleSwitch = (): void => {
    setLocale(next);
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={handleSwitch}
      aria-label={label ?? t('a11y.toggleLanguage')}
      data-locale={locale}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2.5 text-fg-muted',
        'transition-colors duration-fast ease-out hover:bg-surface-3 hover:text-fg',
        'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
        className,
      )}
    >
      <Languages className="size-4" aria-hidden="true" />
      {/* 按钮上显示的是「目标语言」的自称（中文 / EN），
                所以它的 lang 应该跟着那个语言走，而不是当前页面语言。 */}
            <span
              className="font-mono text-xs uppercase"
              lang={next === 'zh' ? 'zh-CN' : 'en'}
            >
              {t(next === 'zh' ? 'lang.zh' : 'lang.en')}
            </span>
    </button>
  );
}
LanguageToggle.displayName = 'LanguageToggle';
