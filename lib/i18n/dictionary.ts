// 字典类型与读取。messages/*.json 是扁平 key，中英两份必须逐键对应，
// 键集合不一致由 scripts/check-content.ts 在构建期拦住。
import en from '@/messages/en.json';
import zh from '@/messages/zh.json';
import { DEFAULT_LOCALE, type Locale } from './config';

export type Dictionary = typeof zh;

export type DictionaryKey = keyof Dictionary;

export function getDictionary(locale: Locale): Dictionary {
  return locale === DEFAULT_LOCALE ? zh : (en as unknown as Dictionary);
}
