import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface MarkdownTableProps extends ComponentPropsWithoutRef<'table'> {
  /** 横向滚动区域的可读名称；Markdown 表格没有 caption，读屏靠它知道这是什么表。 */
  label: string;
  /** 窄屏下的可见提示（表格在容器内横滑）；读屏已由 label 说明，这里 aria-hidden。 */
  hint?: string;
  /** react-markdown 会传入 HAST 节点，这里只用于透传前剔除，不落到 DOM 上。 */
  node?: unknown;
}

/**
 * GFM 表格的渲染壳（V-7）：数据仍由 content/*.mdx 提供，这里只负责呈现。
 * 外层是可聚焦的横向滚动容器：窄屏下表格自身保持最小可读列宽（36rem）、在容器内
 * 横滑，不会把整页撑破；键盘用户也能用方向键滚动。边框 / padding / 表头底色
 * 继续由 prose-site 的 table / th / td 规则负责，不在这里重复。
 */
export function MarkdownTable({
  label,
  hint,
  node: _node,
  children,
  className,
  ...props
}: MarkdownTableProps): ReactNode {
  return (
    <div className="prose-table">
      <div role="region" aria-label={label} tabIndex={0} className="max-w-full overflow-x-auto">
        <table {...props} className={cn('min-w-[36rem]', className)}>
          {children}
        </table>
      </div>
      {hint === undefined ? null : (
        <p aria-hidden="true" className="mt-1.5 text-xs text-fg-subtle sm:hidden">
          {hint}
        </p>
      )}
    </div>
  );
}
MarkdownTable.displayName = 'MarkdownTable';
