import type { ReactNode } from 'react';
import { Container } from '@/components/layout/Container';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading(): ReactNode {
  return (
    <div className="py-24" role="status" aria-label="内容加载中">
      <Container className="flex flex-col gap-10">
        <div className="flex max-w-3xl flex-col gap-4">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-5 w-4/5" />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28 w-full" />
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </Container>
    </div>
  );
}
