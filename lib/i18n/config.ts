// 语言配置的单一来源：服务端读 cookie、客户端写 cookie 都从这里取键名与默认值，
// 避免两处各写一个字符串导致语言状态不同步。

export const LOCALES = ['zh', 'en'] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'zh';

export const LOCALE_COOKIE = 'csitp-lang';

export const LOCALE_TAGS: Record<Locale, string> = {
  zh: 'zh-CN',
  en: 'en-US',
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/**
 * 把 cookie 原始值规整成受支持的 locale。
 * 容忍 `zh-CN`、`EN` 这类写法，非法值一律回落到默认语言。
 */
export function parseLocaleCookie(raw: string | undefined | null): Locale {
  if (typeof raw !== 'string') {
    return DEFAULT_LOCALE;
  }

  const normalized = raw.trim().toLowerCase().slice(0, 2);
  return isLocale(normalized) ? normalized : DEFAULT_LOCALE;
}

/** 生成写入 document.cookie 的字符串；一年过期，SameSite=Lax，非敏感故不设 httpOnly。 */
export function serializeLocaleCookie(locale: Locale, maxAgeSeconds = 60 * 60 * 24 * 365): string {
  return `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax`;
}
