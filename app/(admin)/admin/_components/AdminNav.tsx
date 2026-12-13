'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { LogoMark } from '@/components/art/LogoMark';
import { Button } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';
import { logoutAction } from '@/app/actions/admin/auth';

export interface AdminNavItem {
  href: string;
  label: string;
}

export interface AdminNavProps {
  items: AdminNavItem[];
  logoutLabel: string;
  homeLabel: string;
}

export function AdminNav({ items, logoutLabel, homeLabel }: AdminNavProps): React.ReactNode {
  const pathname = usePathname();

  return (
    <header className="surface-glass sticky top-0 z-40 border-b border-line">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/admin" className="flex items-center gap-2 text-sm font-semibold text-fg">
          <LogoMark aria-hidden="true" className="size-6" />
          <span>管理后台</span>
        </Link>

        <nav aria-label="后台导航" className="flex flex-1 flex-wrap items-center gap-1">
          {items.map((item) => {
            const active = item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm transition-colors duration-fast',
                  'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
                  active ? 'bg-surface-2 text-fg' : 'text-fg-muted hover:bg-surface-2 hover:text-fg',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/">{homeLabel}</Link>
          </Button>

          <form action={logoutAction}>
            <Button type="submit" variant="secondary" size="sm">
              <LogOut className="size-4" aria-hidden="true" />
              {logoutLabel}
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
AdminNav.displayName = 'AdminNav';
