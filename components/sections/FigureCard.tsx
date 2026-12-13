'use client';

import { useState, type ReactNode } from 'react';
import Image from 'next/image';
import { Download, Maximize2, Table } from 'lucide-react';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/components/ui/cn';

export interface FigureCardProps {
  src: string;
  alt: string;
  title: string;
  caption: string;
  source?: string;
  pdfHref?: string;
  dataHref?: string;
  onOpen?: () => void;
  /** 模糊占位：传了就启用 blur 过渡，不传就空占位。 */
  blurDataURL?: string;
  className?: string;
}

export function FigureCard({
  src,
  alt,
  title,
  caption,
  source,
  pdfHref,
  dataHref,
  onOpen,
  blurDataURL,
  className,
}: FigureCardProps): ReactNode {
  const [open, setOpen] = useState(false);

  return (
    <figure className={cn('surface-card spotlight border-beam flex flex-col gap-3 p-4 transition-shadow duration-base hover:shadow-glow', className)}>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button
            type="button"
            aria-label={`放大查看：${title}`}
            onClick={() => {
              onOpen?.();
            }}
            className={cn(
              'group relative aspect-[16/10] w-full overflow-hidden rounded-md border border-line bg-surface-2',
              'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
            )}
          >
            <Image
              src={src}
              alt={alt}
              fill
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              placeholder={blurDataURL === undefined ? 'empty' : 'blur'}
              blurDataURL={blurDataURL}
              className="object-contain transition-transform duration-slow ease-out group-hover:scale-[1.04]"
            />
            <span
              aria-hidden="true"
              className="absolute right-2 bottom-2 inline-flex size-8 items-center justify-center rounded-md bg-overlay text-fg opacity-0 transition-opacity duration-fast group-hover:opacity-100"
            >
              <Maximize2 className="size-4" />
            </span>
          </button>
        </DialogTrigger>

        <DialogContent title={title} description={caption} className="max-w-4xl">
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-md border border-line bg-surface-2">
            <Image src={src} alt={alt} fill sizes="90vw" className="object-contain" />
          </div>
        </DialogContent>
      </Dialog>

      <figcaption className="flex flex-col gap-1.5">
        <h3 className="font-serif text-base leading-snug font-semibold text-fg">{title}</h3>
        <p className="text-sm leading-relaxed text-fg-muted">{caption}</p>
        {source === undefined ? null : (
          <p className="font-mono text-xs text-fg-subtle">出处：{source}</p>
        )}
      </figcaption>

      {pdfHref === undefined && dataHref === undefined ? null : (
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3 text-xs">
          {pdfHref === undefined ? null : (
            <a
              href={pdfHref}
              download
              className="inline-flex items-center gap-1.5 text-fg-muted transition-colors duration-fast hover:text-fg"
            >
              <Download className="size-3.5" aria-hidden="true" />
              下载 PDF
            </a>
          )}
          {dataHref === undefined ? null : (
            <a
              href={dataHref}
              className="inline-flex items-center gap-1.5 text-fg-muted transition-colors duration-fast hover:text-fg"
            >
              <Table className="size-3.5" aria-hidden="true" />
              查看数据
            </a>
          )}
        </div>
      )}
    </figure>
  );
}
FigureCard.displayName = 'FigureCard';
