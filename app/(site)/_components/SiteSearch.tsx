'use client';

import { useId, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

export interface SiteSearchItem {
  /** 卷号，例如 02。 */
  no: string;
  href: string;
  title: string;
  /** 这一卷回答的问题，用来让搜索按"我想知道什么"命中。 */
  detail: string;
}

export interface SiteSearchLabels {
  /** 输入框的无障碍名称。 */
  label: string;
  placeholder: string;
  empty: string;
  /** 形如 `{count} 条匹配`。 */
  resultCount: string;
}

export interface SiteSearchProps {
  items: SiteSearchItem[];
  labels: SiteSearchLabels;
}

/** 最多显示几条结果：404 页不是搜索页，给到能一眼扫完的数量就够。 */
const MAX_RESULTS = 6;

function fill(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replace(`{${key}}`, String(value)),
    template,
  );
}

/**
 * 404 页的站内检索。
 *
 * 站点没有后端搜索路由，但有 12 卷结构化的元数据（卷号 / 标题 / 这一卷回答什么）。
 * 在这里做一次纯前端过滤，比"对不起找不到"更有用：
 * 读者可以按卷名找，也可以按自己想问的问题找。
 */
export function SiteSearch({ items, labels }: SiteSearchProps): ReactNode {
  const [query, setQuery] = useState('');
  const inputId = useId();

  const keyword = query.trim().toLowerCase();
  const results =
    keyword.length === 0
      ? []
      : items
          .filter((item) => `${item.no} ${item.title} ${item.detail} ${item.href}`.toLowerCase().includes(keyword))
          .slice(0, MAX_RESULTS);

  return (
    <div className="flex flex-col gap-3">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
        }}
        className="flex items-center gap-2"
      >
        <label htmlFor={inputId} className="sr-only">
          {labels.label}
        </label>
        <span aria-hidden="true" className="text-fg-subtle">
          <Search className="size-4" />
        </span>
        <Input
          id={inputId}
          type="search"
          value={query}
          placeholder={labels.placeholder}
          autoComplete="off"
          onChange={(event) => {
            setQuery(event.currentTarget.value);
          }}
        />
      </form>

      <p role="status" aria-live="polite" className="text-xs text-fg-subtle">
        {keyword.length === 0 ? null : fill(labels.resultCount, { count: results.length })}
      </p>

      {keyword.length === 0 ? null : results.length === 0 ? (
        <p className="text-sm text-fg-muted">{labels.empty}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line border-y border-line">
          {results.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex items-baseline gap-3 py-3 transition-colors duration-fast hover:text-brand focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none"
              >
                <span className="label-num shrink-0 text-fg-subtle">{item.no}</span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-medium text-fg">{item.title}</span>
                  <span className="text-xs text-fg-muted">{item.detail}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
SiteSearch.displayName = 'SiteSearch';
