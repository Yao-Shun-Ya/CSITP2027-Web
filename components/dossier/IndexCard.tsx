'use client';

import type { PointerEvent, ReactNode } from 'react';
import Link from 'next/link';
import { cn } from '@/components/ui/cn';

export interface IndexCardProps {
  no: string;
  title: string;
  summary: string;
  audience: string;
  minutes: string;
  href: string;
  /**
   * 卷号的量词（zh「卷」/ en「Vol」）。IndexCard 是 client 组件、拿不到服务端字典，
   * 语言只能由调用方传进来；不传时沿用中文默认值。
   */
  volumeLabel?: string;
  className?: string;
}

const TILT_DEGREES = 5;

/**
 * 索引卡：总目里的一个入口。
 *
 * 每张卡必须回答三件事——这一卷是什么、适合谁、要多久——否则它就只是一张卡片。
 * 交互上它是一块被灯照着的片夹：指针靠近时卡面轻微倾斜、边框有光束绕行、
 * 光斑跟着指针走，卷号盖成朱砂印。
 */
export function IndexCard({
  no,
  title,
  summary,
  audience,
  minutes,
  href,
  volumeLabel = '卷',
  className,
}: IndexCardProps): ReactNode {
  const onPointerMove = (event: PointerEvent<HTMLAnchorElement>): void => {
    const host = event.currentTarget;
    const rect = host.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const ratioX = rect.width === 0 ? 0 : (x / rect.width - 0.5) * 2;
    const ratioY = rect.height === 0 ? 0 : (y / rect.height - 0.5) * 2;

    host.style.setProperty('--spot-x', `${x.toFixed(1)}px`);
    host.style.setProperty('--spot-y', `${y.toFixed(1)}px`);
    host.style.setProperty('--tilt-x', `${(-ratioY * TILT_DEGREES).toFixed(2)}deg`);
    host.style.setProperty('--tilt-y', `${(ratioX * TILT_DEGREES).toFixed(2)}deg`);
  };

  const onPointerLeave = (event: PointerEvent<HTMLAnchorElement>): void => {
    const host = event.currentTarget;
    host.style.setProperty('--tilt-x', '0deg');
    host.style.setProperty('--tilt-y', '0deg');
  };

  return (
    <Link
      href={href}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className={cn(
        'surface-card tilt-card spotlight border-beam group flex h-full flex-col gap-2 p-4',
        'hover:border-line-strong hover:shadow-raised',
        'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
        className,
      )}
    >
      <span className="flex items-center gap-2">
        <span className="label-num text-fg-subtle transition-colors duration-base group-hover:text-accent">
          {volumeLabel} {no}
        </span>
        <span
          aria-hidden="true"
          className="h-px flex-1 origin-left bg-rule transition-transform duration-base group-hover:scale-x-110 group-hover:bg-brand"
        />
      </span>
      <span className="font-serif text-lg leading-[1.3] font-semibold text-fg transition-colors duration-base group-hover:text-brand">
        {title}
      </span>
      <span className="text-sm leading-relaxed text-fg-muted">{summary}</span>
      <span className="mt-auto flex items-center gap-2 pt-2 text-xs text-fg-subtle">
        <span>{audience}</span>
        <span aria-hidden="true">·</span>
        <span>{minutes}</span>
      </span>
    </Link>
  );
}
IndexCard.displayName = 'IndexCard';
