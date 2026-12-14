// tests/components/helpers.tsx —— 组件测试共用的渲染入口：真实 I18nProvider + RTL render。
//
// 不 mock 语言上下文：组件通过 useI18n() 取默认文案，测试要验证的正是这份真实文案。

import type { ReactElement, ReactNode } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { I18nProvider } from '@/lib/i18n/provider';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/config';

export function renderWithI18n(ui: ReactElement, locale: Locale = DEFAULT_LOCALE): RenderResult {
  return render(<I18nProvider initialLocale={locale}>{ui}</I18nProvider>);
}

export function wrapWithI18n(node: ReactNode, locale: Locale = DEFAULT_LOCALE): ReactElement {
  return <I18nProvider initialLocale={locale}>{node}</I18nProvider>;
}
