import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import { getServerDictionary } from '@/lib/i18n/server';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
  ariaLabel?: string;
}

/**
 * JSON-LD 用 children 传字符串而不是 dangerouslySetInnerHTML：
 * React 对 <script> 的文本内容走内联脚本专用转义，语义等价且不触发 react/no-danger。
 */
export async function Breadcrumbs({
  items,
  className,
  ariaLabel,
}: BreadcrumbsProps): Promise<ReactNode> {
  // 默认导航名必须随语言走：13 个页面都只传 items，不传 ariaLabel。
  const label = ariaLabel ?? (await getServerDictionary())['a11y.breadcrumb'];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.label,
      ...(item.href === undefined ? {} : { item: item.href }),
    })),
  };

  return (
    <>
      <nav aria-label={label} className={cn('flex items-center', className)}>
        <ol className="flex flex-wrap items-center gap-1 text-sm text-fg-muted">
          {items.map((item, index) => {
            const last = index === items.length - 1;
            return (
              <li key={`${String(index)}-${item.label}`} className="flex items-center gap-1">
                {index > 0 ? (
                  <ChevronRight className="size-3.5 text-fg-subtle" aria-hidden="true" />
                ) : null}
                {item.href === undefined || last ? (
                  <span aria-current={last ? 'page' : undefined} className={cn(last && 'text-fg')}>
                    {item.label}
                  </span>
                ) : (
                  <Link href={item.href} className="transition-colors duration-fast hover:text-fg">
                    {item.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
    </>
  );
}
Breadcrumbs.displayName = 'Breadcrumbs';
