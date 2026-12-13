import type { ReactNode } from 'react';
import { NotFoundView } from '@/app/(site)/_components/NotFoundView';

/**
 * 404 路由。
 *
 * 这里只保留一行装配：真正的界面在 NotFoundView（client）里，
 * 因为 404 需要读语言上下文并做纯前端检索；保持本文件是 Server Component，
 * 避免 Next 对 not-found 的渲染约束踩坑。
 */
export default function NotFound(): ReactNode {
  return <NotFoundView />;
}
