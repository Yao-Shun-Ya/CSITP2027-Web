'use client';

import { useState, type ReactNode } from 'react';
import { ThemedImage, darkFigureSrc } from '@/components/media/ThemedImage';
import { Download, Maximize2, Table } from 'lucide-react';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { cn } from '@/components/ui/cn';
import { useI18n } from '@/lib/i18n/provider';

export interface FigureMetric {
  /** 量名（来自 claim 的 label，例如「R1 不同答案数上界」）。 */
  label: string;
  /** 量与单位（来自 formatClaim，例如「20 个不同答案」）。 */
  value: string;
}

export interface FigureCardProps {
  src: string;
  alt: string;
  title: string;
  caption: string;
  source?: string;
  pdfHref?: string;
  dataHref?: string;
  /** 图里支撑结论的关键量：样本量 / 统计量 / 口径。传了就补在图注下方。 */
  metrics?: readonly FigureMetric[];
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
  metrics,
  onOpen,
  blurDataURL,
  className,
}: FigureCardProps): ReactNode {
  const [open, setOpen] = useState(false);
  const { t, locale } = useI18n();
  const sep = locale === 'en' ? ': ' : '：';
  /** 图注里的结构性小标签：有现成字典键就用字典，没有的两条按语言就地取词。 */
  const zoomLabel = locale === 'en' ? `Enlarge: ${title}` : `放大查看：${title}`;

  return (
    <figure className={cn('surface-card spotlight border-beam flex flex-col gap-3 p-4 transition-shadow duration-base hover:shadow-glow', className)}>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button
            type="button"
            aria-label={zoomLabel}
            onClick={() => {
              onOpen?.();
            }}
            className="group relative aspect-[16/10] w-full overflow-hidden rounded-md border border-line bg-surface-2"
          >
            <ThemedImage
              src={src}
              darkSrc={darkFigureSrc(src)}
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
            <ThemedImage
              src={src}
              darkSrc={darkFigureSrc(src)}
              alt={alt}
              fill
              sizes="90vw"
              className="object-contain"
            />
          </div>
        </DialogContent>
      </Dialog>

      <figcaption className="flex flex-col gap-1.5">
        <h3 className="font-serif text-base leading-snug font-semibold text-fg">{title}</h3>
        <p className="text-sm leading-relaxed text-fg-muted">{caption}</p>
        {metrics === undefined || metrics.length === 0 ? null : (
          <dl className="mt-0.5 grid gap-x-4 gap-y-2 border-t border-line pt-2 sm:grid-cols-2">
            {metrics.map((metric) => (
              <div key={metric.label} className="flex flex-col gap-0.5">
                <dt className="eyebrow text-fg-subtle">{metric.label}</dt>
                <dd className="text-xs leading-snug font-medium text-fg tabular">{metric.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {source === undefined ? null : (
          <p className="font-mono text-xs text-fg-subtle">
            {t('figures.source')}
            {locale === 'en' ? ': ' : '：'}
            {source}
          </p>
        )}
      </figcaption>

      {pdfHref === undefined && dataHref === undefined ? null : (
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-3 text-xs">
          {pdfHref === undefined ? null : (
            <a
              href={pdfHref}
              download
              aria-label={`${t('figures.downloadPdf')}${sep}${title}`}
              className="inline-flex items-center gap-1.5 text-fg-muted transition-colors duration-fast hover:text-fg [@media(pointer:coarse)]:min-h-11"
            >
              <Download className="size-3.5" aria-hidden="true" />
              {t('figures.downloadPdf')}
            </a>
          )}
          {dataHref === undefined ? null : (
            <a
              href={dataHref}
              aria-label={`${t('figures.viewData')}${sep}${title}`}
              className="inline-flex items-center gap-1.5 text-fg-muted transition-colors duration-fast hover:text-fg [@media(pointer:coarse)]:min-h-11"
            >
              <Table className="size-3.5" aria-hidden="true" />
              {t('figures.viewData')}
            </a>
          )}
        </div>
      )}
    </figure>
  );
}
FigureCard.displayName = 'FigureCard';
