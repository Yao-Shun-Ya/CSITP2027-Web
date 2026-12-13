'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { readToken } from '@/components/art/readToken';
import { cn } from '@/components/ui/cn';
import { fillCopyTemplate, type BLineCopy } from './linesCopy';

export interface LayerStem {
  stem: string;
  layers: {
    image: string;
    gland: string;
    eyelid: string;
  };
}

export interface LayerComparatorProps {
  stems: readonly LayerStem[];
  /**
   * 三层对比器的全部 UI 文案。
   *
   * 为什么要从外面传：这是 client 组件，拿不到服务端字典；而文案必须中英双语。
   * 传的是字符串对象（可序列化），不能传函数——函数跨不过 RSC 边界。
   */
  copy: BLineCopy['layers'];
  className?: string;
}

/** 三种查看方式：只看原图、只看掩膜、以及把掩膜叠回原图。 */
type ViewMode = 'original' | 'mask' | 'overlay';

const VIEW_MODES: readonly ViewMode[] = ['overlay', 'original', 'mask'];

const OPACITY_MIN = 0;
const OPACITY_MAX = 100;
const OPACITY_STEP = 1;
const DEFAULT_GLAND = 70;
const DEFAULT_EYELID = 45;

const CANVAS_MAX_WIDTH = 960;

/**
 * 同一张影像在拖滑块时会被反复请求；缓存 Promise 而不是 Image，
 * 这样并发触发的多次绘制共享同一次解码，不会重复占用内存。
 */
const imageCache = new Map<string, Promise<HTMLImageElement>>();

function loadImage(src: string): Promise<HTMLImageElement> {
  const cached = imageCache.get(src);
  if (cached !== undefined) {
    return cached;
  }

  const pending = new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.decoding = 'async';
    element.onload = () => {
      resolve(element);
    };
    element.onerror = () => {
      imageCache.delete(src);
      // 开发者向的失败原因；页面上展示的是 copy.failed 那句可读提示。
      reject(new Error(`image layer failed to load: ${src}`));
    };
    element.src = src;
  });

  imageCache.set(src, pending);

  return pending;
}

/**
 * 三层影像叠加对比器。
 * 用 Canvas 合成而不是叠三个 <img>：掩膜是黑白 PNG，叠在原图上需要按 alpha 混合，
 * 交给浏览器合成可以避免用 CSS 混合模式时在暗色主题下出现的色偏。
 */
export function LayerComparator({ stems, copy, className }: LayerComparatorProps): ReactNode {
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<ViewMode>('overlay');
  const [glandOpacity, setGlandOpacity] = useState(DEFAULT_GLAND);
  const [eyelidOpacity, setEyelidOpacity] = useState(DEFAULT_EYELID);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const current = stems[index] ?? stems[0];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null || current === undefined) {
      return;
    }
    const context = canvas.getContext('2d');
    if (context === null) {
      return;
    }
    const target = canvas;
    const ctx = context;

    let cancelled = false;

    loadImage(current.layers.image)
      .then((image) => {
        if (cancelled) {
          return undefined;
        }

        const width = Math.min(CANVAS_MAX_WIDTH, image.naturalWidth);
        const height = Math.round((image.naturalHeight / image.naturalWidth) * width);
        target.width = width;
        target.height = height;
        ctx.clearRect(0, 0, width, height);
        ctx.globalAlpha = 1;

        if (mode === 'mask') {
          // 掩膜视图需要纯色底：Canvas 不认 CSS 变量，运行时把 token 解析成颜色。
          ctx.fillStyle = readToken('--bg');
          ctx.fillRect(0, 0, width, height);
        } else {
          ctx.drawImage(image, 0, 0, width, height);
        }

        if (mode === 'original') {
          setFailed(false);
          setReady(true);

          return undefined;
        }

        return Promise.all([
          loadImage(current.layers.gland),
          loadImage(current.layers.eyelid),
        ]).then(([gland, eyelid]) => {
          if (cancelled) {
            return;
          }
          ctx.globalAlpha = mode === 'mask' ? 1 : glandOpacity / OPACITY_MAX;
          ctx.drawImage(gland, 0, 0, width, height);
          ctx.globalAlpha = mode === 'mask' ? 1 : eyelidOpacity / OPACITY_MAX;
          ctx.drawImage(eyelid, 0, 0, width, height);
          ctx.globalAlpha = 1;
          setFailed(false);
          setReady(true);
        });
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [current, eyelidOpacity, glandOpacity, mode]);

  if (current === undefined) {
    return null;
  }

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <Tabs
        value={mode}
        onValueChange={(next) => {
          setMode(next as ViewMode);
        }}
      >
        <TabsList aria-label={copy.tabListAria}>
          {VIEW_MODES.map((item) => (
            <TabsTrigger key={item} value={item}>
              {copy.viewModes[item]}
            </TabsTrigger>
          ))}
        </TabsList>

        {VIEW_MODES.map((item) => (
          <TabsContent key={item} value={item}>
            <div className="relative flex min-h-56 items-center justify-center overflow-hidden rounded-lg border border-line bg-surface-2">
              {failed ? (
                <p role="status" className="p-6 text-sm text-fg-muted">
                  {copy.failed}
                </p>
              ) : (
                <>
                  <canvas
                    ref={canvasRef}
                    role="img"
                    aria-busy={!ready}
                    aria-label={fillCopyTemplate(copy.canvasTemplate, {
                      stem: current.stem,
                      view: copy.viewModes[item],
                    })}
                    className="h-auto w-full"
                  />
                  {ready ? null : (
                    <p
                      aria-hidden="true"
                      className="absolute inset-0 flex items-center justify-center text-xs text-fg-subtle"
                    >
                      {copy.loading}
                    </p>
                  )}
                </>
              )}
            </div>
          </TabsContent>
        ))}
      </Tabs>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="flex items-center justify-between text-xs text-fg-muted">
            <span>{copy.glandOpacity}</span>
            <span className="label-num text-fg">{glandOpacity}%</span>
          </span>
          <input
            type="range"
            min={OPACITY_MIN}
            max={OPACITY_MAX}
            step={OPACITY_STEP}
            value={glandOpacity}
            onChange={(event) => {
              setGlandOpacity(Number(event.target.value));
            }}
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-surface-3 accent-brand"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="flex items-center justify-between text-xs text-fg-muted">
            <span>{copy.eyelidOpacity}</span>
            <span className="label-num text-fg">{eyelidOpacity}%</span>
          </span>
          <input
            type="range"
            min={OPACITY_MIN}
            max={OPACITY_MAX}
            step={OPACITY_STEP}
            value={eyelidOpacity}
            onChange={(event) => {
              setEyelidOpacity(Number(event.target.value));
            }}
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-surface-3 accent-brand"
          />
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <p className="eyebrow text-fg-subtle">{copy.selectCase}</p>
        <div role="group" aria-label={copy.selectCase} className="flex flex-wrap gap-2">
          {stems.map((item, itemIndex) => (
            <button
              key={item.stem}
              type="button"
              aria-pressed={itemIndex === index}
              onClick={() => {
                setIndex(itemIndex);
              }}
              className={cn(
                'rounded-md border px-2.5 py-1.5 font-mono text-xs transition-colors duration-fast',
                'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
                itemIndex === index
                  ? 'border-brand bg-brand-soft text-brand'
                  : 'border-line bg-surface-2 text-fg-muted hover:text-fg',
              )}
            >
              {item.stem}
            </button>
          ))}
        </div>
      </div>

      <p className="flex flex-wrap items-center gap-2 text-xs leading-relaxed text-fg-subtle">
        <Badge variant="warn">{copy.caution}</Badge>
        {copy.cautionNote}
      </p>
    </div>
  );
}
