/**
 * 本地化文本取值工具。
 *
 * 内容层里有些字段**正在**从「纯字符串」迁移到 `{zh, en}`（例如 `figures[].source`、
 * `reversals[].source`、`compliance` 的不可写清单）。迁移期间两种形态会共存，
 * 页面不应该为每种字段各写一遍兼容分支。
 */
import type { Locale } from '@/lib/i18n/config';

/** 内容层里「可能单语、也可能双语」的字段形态。 */
export type MaybeLocalized = string | { zh: string; en?: string };

/**
 * 按语言取文本：双语取对应语言（en 缺失时回退 zh），单语原样返回。
 * 空串也原样返回——调用方靠它判断「这个字段没有内容」。
 */
export function pickLocalized(value: MaybeLocalized | undefined, locale: Locale): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === 'string') {
    return value;
  }
  return locale === 'en' ? (value.en ?? value.zh) : value.zh;
}
