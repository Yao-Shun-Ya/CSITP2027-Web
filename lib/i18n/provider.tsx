'use client';

// 客户端语言上下文：服务端已按 cookie 解析出 initialLocale，
// 切换时只写 cookie 与本地状态，不做整页刷新以外的路由跳转。
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { serializeLocaleCookie, type Locale } from './config';
import { getDictionary, type Dictionary, type DictionaryKey } from './dictionary';

export interface I18nContextValue {
  locale: Locale;
  dictionary: Dictionary;
  t: (key: DictionaryKey) => string;
  setLocale: (next: Locale) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export interface I18nProviderProps {
  initialLocale: Locale;
  children: ReactNode;
}

export function I18nProvider({ initialLocale, children }: I18nProviderProps): ReactNode {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const setLocale = useCallback((next: Locale): void => {
    setLocaleState(next);
    if (typeof document !== 'undefined') {
      document.cookie = serializeLocaleCookie(next);
    }
  }, []);

  const value = useMemo<I18nContextValue>(() => {
    const dictionary = getDictionary(locale);

    return {
      locale,
      dictionary,
      t: (key: DictionaryKey): string => dictionary[key],
      setLocale,
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const value = useContext(I18nContext);
  if (value === null) {
    throw new Error('useI18n 必须在 <I18nProvider> 内部使用');
  }

  return value;
}
