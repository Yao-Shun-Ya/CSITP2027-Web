'use client';

import type { ReactNode } from 'react';
import { useI18n } from '@/lib/i18n/provider';
import { OPEN_ONBOARDING_EVENT } from './Onboarding';

/** 「怎么读这份档案」入口：页脚与全站地图都用它唤起导览。 */
export function OnboardingTrigger({ className }: { className?: string }): ReactNode {
  const { t } = useI18n();

  return (
    <button
      type="button"
      onClick={() => {
        window.dispatchEvent(new Event(OPEN_ONBOARDING_EVENT));
      }}
      className={className ?? 'tick-hover text-xs text-brand'}
    >
      {t('seal.howToRead')}
    </button>
  );
}
OnboardingTrigger.displayName = 'OnboardingTrigger';
