import type { ReactNode } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/layout/Container';

const SUGGESTIONS: readonly { href: string; label: string }[] = [
  { href: '/research', label: '研究总览' },
  { href: '/figures', label: '图表库' },
  { href: '/compliance', label: '口径与声明' },
];

export default function NotFound(): ReactNode {
  return (
    <div className="flex min-h-dvh items-center py-24">
      <Container size="sm">
        <div className="surface-card flex flex-col gap-6 p-8">
          <div className="flex flex-col gap-2">
            <p className="label-num text-brand">404</p>
            <h1 className="font-serif text-2xl font-bold text-fg sm:text-3xl">找不到这一页</h1>
            <p className="text-sm leading-relaxed text-fg-muted">
              链接可能已变更，或者地址输入有误。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button asChild>
              <Link href="/">回到首页</Link>
            </Button>
          </div>

          <div className="flex flex-col gap-2 border-t border-line pt-5">
            <p className="eyebrow text-fg-subtle">也可以从这里继续</p>
            <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {SUGGESTIONS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-sm text-brand underline-offset-4 transition-colors duration-fast hover:text-fg hover:underline"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </div>
  );
}
