import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';
import type { FolioTocItem } from '@/components/dossier';

export interface SectionIndexProps {
  items: readonly FolioTocItem[];
  label?: string;
  className?: string;
}

/**
 * 小节索引：1280–1535 这一档的页内锚点目录。
 *
 * FolioLayout 的卷脊目录只在 2xl 才出现（窄屏要留正文宽度），
 * 于是评审最常用的笔记本尺寸没有任何页内导航。这条索引放在边注栏里
 * 只在 `xl` 到 `2xl` 之间显示：`<xl` 时边注会落到正文下方，目录跟着掉到页尾，
 * 不如不给；`2xl` 起卷脊目录接管。任何一档屏宽都不会出现两份目录。
 */
export function SectionIndex({
  items,
  label = '本卷小节',
  className,
}: SectionIndexProps): ReactNode {
  if (items.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label={label}
      className={cn(
        'hidden flex-col gap-2 border-y border-line px-4 py-3 sm:px-5 xl:flex 2xl:hidden',
        className,
      )}
    >
      <span className="eyebrow text-fg-subtle">{label}</span>
      <ol className="flex flex-wrap gap-x-4 gap-y-1.5">
        {items.map((item, index) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              className={cn(
                'inline-flex items-baseline gap-1.5 rounded-sm text-xs text-fg-muted',
                'transition-colors duration-fast hover:text-fg',
                'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
              )}
            >
              <span className="label-num text-fg-subtle">
                {String(index + 1).padStart(2, '0')}
              </span>
              {item.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
