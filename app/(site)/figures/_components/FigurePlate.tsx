'use client';

import { useState, type ReactNode } from 'react';
import { ThemedImage, darkFigureSrc } from '@/components/media/ThemedImage';
import { Download, Maximize2, Table } from 'lucide-react';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/components/ui/cn';
import { useI18n } from '@/lib/i18n/provider';
import { CopyCaptionButton } from './CopyCaptionButton';
import type { FiguresCopy } from './labels';
import type { GalleryFigure } from './types';

export interface FigurePlateProps {
  figure: GalleryFigure;
  copy: FiguresCopy;
  /** 通用文案（来自 messages）：出处 / 下载 / 再复制状态的播报。 */
  labels: {
    source: string;
    scope: string;
    copied: string;
    copyFailed: string;
  };
  /** 「查看数据表」：切到数据视图并滚到对应的那张表。 */
  onOpenData?: (datasetId: string) => void;
}

function joinItems(items: readonly { label: string; value: string }[]): string {
  return items.map((item) => (item.label.length === 0 ? item.value : `${item.label} ${item.value}`)).join(' · ');
}

/**
 * 图版：一张图 + 一段学术图注。
 *
 * 与首页的 FigureCard 分开，是因为这里的图注要固定三行（n / 统计量 / 口径）——
 * 这三行是「图能证明什么」的全部信息，缺一行，图就退回成装饰。
 */
export function FigurePlate({ figure, copy, labels, onOpenData }: FigurePlateProps): ReactNode {
  const [open, setOpen] = useState(false);
  const { locale } = useI18n();
  const sep = locale === 'en' ? ': ' : '：';
  /** 同一页有 22 张图：复制/PDF/数据表按钮的可访问名必须带图标题，读屏列表里才能区分。 */
  const withTitle = (label: string): string => `${label}${sep}${figure.title}`;

  const nText = figure.meta.n.length === 0 ? copy.sampleSizeMissing : joinItems(figure.meta.n);
  const statText = figure.meta.statistics.length === 0 ? '—' : joinItems(figure.meta.statistics);
  const scopeText = figure.meta.scope.length === 0 ? '—' : figure.meta.scope;

  const citation = [
    figure.title,
    figure.caption,
    `${copy.sampleSize} = ${nText}`,
    `${copy.statistic} = ${statText}`,
    `${labels.scope} · ${scopeText}`,
    `${labels.source} · ${figure.source}`,
  ].join('\n');

  return (
    <figure className="surface-card flex flex-col">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button
            type="button"
            aria-label={`${figure.title} — ${figure.alt}`}
            className="group relative aspect-[16/10] w-full overflow-hidden rounded-t-lg border-b border-line bg-surface-2"
          >
            <ThemedImage
              src={figure.src}
              darkSrc={darkFigureSrc(figure.src)}
              alt={figure.alt}
              fill
              sizes="(min-width: 1536px) 42vw, (min-width: 1024px) 46vw, 100vw"
              className="object-contain p-2"
            />
            <span
              aria-hidden="true"
              className="absolute right-2 bottom-2 inline-flex size-8 items-center justify-center rounded-md bg-overlay text-fg opacity-0 transition-opacity duration-fast group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              <Maximize2 className="size-4" />
            </span>
          </button>
        </DialogTrigger>

        <DialogContent title={figure.title} description={figure.caption} className="max-w-4xl">
          <div className="relative aspect-[16/10] w-full overflow-hidden rounded-md border border-line bg-surface-2">
            <ThemedImage
                src={figure.src}
                darkSrc={darkFigureSrc(figure.src)}
                alt={figure.alt}
                fill
                sizes="90vw"
                className="object-contain"
              />
          </div>
        </DialogContent>
      </Dialog>

      <figcaption className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-1.5">
          <h3 className="font-serif text-base leading-snug font-semibold text-fg">{figure.title}</h3>
          <p className="text-sm leading-relaxed text-fg-muted">{figure.caption}</p>
        </div>

        {/* 固定三行：n / 统计量 / 口径。缺项也保留行，读者一眼知道缺什么。 */}
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 border-t border-line pt-3 text-xs leading-relaxed">
          <dt className="font-mono text-fg-subtle">{copy.sampleSize} =</dt>
          <dd className={cn('min-w-0 text-fg', figure.meta.n.length === 0 && 'text-fg-subtle')}>{nText}</dd>

          <dt className="text-fg-subtle">{copy.statistic} =</dt>
          <dd className={cn('min-w-0 text-fg', figure.meta.statistics.length === 0 && 'text-fg-subtle')}>
            {statText}
          </dd>

          <dt className="text-fg-subtle">{labels.scope}</dt>
          <dd className="min-w-0 text-fg-muted">{scopeText}</dd>
        </dl>

        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3">
          <span className="label-num text-fg-subtle">
            {labels.source} · {figure.source}
          </span>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            <CopyCaptionButton
              text={citation}
              label={copy.copyCaption}
              ariaLabel={withTitle(copy.copyCaption)}
              copiedLabel={labels.copied}
              failedLabel={labels.copyFailed}
            />
            {figure.pdf === undefined ? null : (
              <a
                href={figure.pdf}
                download
                aria-label={locale === 'en' ? `Download PDF: ${figure.title}` : `下载《${figure.title}》PDF`}
                className="inline-flex items-center gap-1.5 text-xs text-fg-muted transition-colors duration-fast hover:text-fg [@media(pointer:coarse)]:min-h-11"
              >
                <Download className="size-3.5" aria-hidden="true" />
                PDF
              </a>
            )}
            {figure.dataset === undefined || onOpenData === undefined ? null : (
              <button
                type="button"
                onClick={() => {
                  onOpenData(figure.dataset?.id ?? '');
                }}
                aria-label={withTitle(copy.dataLink)}
                className="inline-flex items-center gap-1.5 text-xs text-fg-muted transition-colors duration-fast hover:text-fg [@media(pointer:coarse)]:min-h-11"
              >
                <Table className="size-3.5" aria-hidden="true" />
                {copy.dataLink}
              </button>
            )}
          </div>
        </div>
      </figcaption>
    </figure>
  );
}
FigurePlate.displayName = 'FigurePlate';
