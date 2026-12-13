import type { ReactNode } from 'react';
import { Container } from '@/components/layout/Container';
import { Skeleton } from '@/components/ui/skeleton';
import { getServerDictionary } from '@/lib/i18n/server';

const SKELETON_TILES = ['a', 'b', 'c'] as const;
const SKELETON_PARAGRAPH_LINES = ['a', 'b', 'c', 'd'] as const;

/**
 * 路由级加载骨架。
 *
 * 尺寸不是随便给的：它照着卷宗页的真实版式摆——顶栏占位 → 封面（卷号 / 两行大标题 / 一句问题）
 * → 节标题 → 内容网格，xl 以上还留出边注栏的宽度。
 * 这样骨架换真内容时高度基本不变，不会把读者正在读的位置顶走（CLS）。
 */
export default async function Loading(): Promise<ReactNode> {
  const t = await getServerDictionary();

  return (
    <div role="status" aria-live="polite" aria-label={t['a11y.loading']} className="min-h-dvh">
      {/* 顶栏占位：site layout 的 header 是 h-16，骨架没有它就等于整页先跳一下。 */}
      <div aria-hidden="true" className="h-16 border-b border-line" />

      <Container className="pt-8">
        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_18rem] 2xl:grid-cols-[11rem_minmax(0,1fr)_20rem]">
          {/* 卷宗脊（仅 2xl 出现，与 FolioLayout 一致） */}
          <div aria-hidden="true" className="hidden flex-col gap-3 border-l border-line pl-4 2xl:flex">
            <Skeleton className="h-3 w-14" />
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-16" />
          </div>

          <div aria-hidden="true" className="flex min-w-0 flex-col gap-6">
            {/* 面包屑 + 封面 */}
            <Skeleton className="h-3 w-40" />
            <div className="flex flex-col gap-4 border-b border-line pb-7">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-11 w-full max-w-2xl" />
              <Skeleton className="h-11 w-3/5 max-w-xl" />
              <Skeleton className="mt-2 h-5 w-full max-w-3xl" />
            </div>

            {/* 第一节：节标题 + 一句说明 */}
            <div className="flex flex-col gap-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-8 w-64" />
              <Skeleton className="h-4 w-full max-w-2xl" />
            </div>

            {/* 内容网格（对应首页 StatGrid / 卷内卡片的三列节奏） */}
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {SKELETON_TILES.map((key) => (
                <Skeleton key={key} className="h-32 w-full" />
              ))}
            </div>

            {/* 正文段落 */}
            <div className="flex flex-col gap-3">
              {SKELETON_PARAGRAPH_LINES.map((key, index) => (
                <Skeleton key={key} className={index === SKELETON_PARAGRAPH_LINES.length - 1 ? 'h-4 w-2/3' : 'h-4 w-full'} />
              ))}
            </div>
          </div>

          {/* 边注栏（xl 以上出现，与 FolioLayout 一致） */}
          <div aria-hidden="true" className="hidden flex-col gap-4 xl:flex">
            <Skeleton className="h-36 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        </div>
      </Container>
    </div>
  );
}
