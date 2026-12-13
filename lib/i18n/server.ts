// Server Component 侧的语言解析：只读 cookie，不写。
import { cookies } from 'next/headers';
import { LOCALE_COOKIE, parseLocaleCookie, type Locale } from './config';
import { getDictionary, type Dictionary } from './dictionary';

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  return parseLocaleCookie(store.get(LOCALE_COOKIE)?.value);
}

export async function getServerDictionary(): Promise<Dictionary> {
  return getDictionary(await getLocale());
}
