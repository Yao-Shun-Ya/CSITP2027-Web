'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Container } from '@/components/layout/Container';

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: ErrorPageProps): ReactNode {
  const isProduction = process.env.NODE_ENV === 'production';

  useEffect(() => {
    // 只把摘要打进控制台：完整 message 可能含内部路径，不该出现在用户面前。
    console.error('[app/error]', error.digest ?? 'no-digest');
  }, [error.digest]);

  return (
    <div className="flex min-h-dvh items-center py-24">
      <Container size="sm">
        <div className="surface-card flex flex-col gap-6 p-8">
          <div className="flex flex-col gap-2">
            <p className="eyebrow text-danger">页面出错了</p>
            <h1 className="font-serif text-2xl font-bold text-fg sm:text-3xl">这页没能正常渲染</h1>
            <p className="text-sm leading-relaxed text-fg-muted">
              可以重试，或回到首页。如果反复出现，请把错误码反馈给我们。
            </p>
          </div>

          {error.digest === undefined ? null : (
            <p className="font-mono text-xs text-fg-subtle tabular">错误码：{error.digest}</p>
          )}

          {isProduction ? null : (
            <pre className="overflow-auto rounded-md border border-line bg-surface-2 p-3 font-mono text-xs text-fg-muted">
              {error.message}
            </pre>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={() => {
                reset();
              }}
            >
              重试
            </Button>
            <Button asChild variant="secondary">
              <Link href="/">回到首页</Link>
            </Button>
          </div>
        </div>
      </Container>
    </div>
  );
}
