'use client';

// Canvas 2D 动画循环的统一实现：把 DPR、尺寸、可见性、标签页休眠、
// 动效降级、帧率与预算申请全部收在一处，业务侧只写 draw。
import { useEffect, useRef, useState, type RefObject } from 'react';
import { useMotionBudget, type MotionRelease } from './MotionProvider';

export interface CanvasLoopOptions {
  /** `t` 为自启动起的秒数，`w` / `h` 为 CSS 像素尺寸（已按 DPR 缩放好坐标系）。 */
  draw: (ctx: CanvasRenderingContext2D, t: number, w: number, h: number) => void;
  fps?: number;
  /** 交给调用方应用到 <canvas>；hook 自身不消费 className。 */
  className?: string;
  /** 装饰性画布默认对辅助技术隐藏。 */
  ariaHidden?: boolean;
}

export interface CanvasLoopResult {
  ref: RefObject<HTMLCanvasElement | null>;
  isRunning: boolean;
}

const MAX_DEVICE_PIXEL_RATIO = 2;
const DEFAULT_FPS = 60;
/** rAF 时间戳有约 1ms 的抖动，不留容差会把 60fps 误判成 30fps。 */
const FRAME_TOLERANCE_MS = 1;

export function useCanvasLoop(options: CanvasLoopOptions): CanvasLoopResult {
  const { draw, fps = DEFAULT_FPS, ariaHidden = true } = options;
  const { reduced, acquire } = useMotionBudget();
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const drawRef = useRef(draw);

  // draw 每次渲染都是新闭包，用 ref 承接，循环本身不必重建。
  useEffect(() => {
    drawRef.current = draw;
  }, [draw]);

  useEffect(() => {
    const canvas = ref.current;
    if (canvas === null) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (ctx === null) {
      return;
    }

    if (ariaHidden) {
      canvas.setAttribute('aria-hidden', 'true');
    }

    let release: MotionRelease | null = null;
    if (!reduced) {
      release = acquire('canvas');
    }
    const animated = release !== null && release.granted;

    let rafId = 0;
    let staticRafId = 0;
    let inView = false;
    let width = 0;
    let height = 0;
    let origin = 0;
    let lastPaint = 0;
    const interval = 1000 / Math.max(1, fps) - FRAME_TOLERANCE_MS;

    const measure = (): void => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_DEVICE_PIXEL_RATIO);
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const paint = (time: number): void => {
      drawRef.current(ctx, time, width, height);
    };

    // 静态帧也要等一帧：ResizeObserver 回调之前画布尺寸可能还是 0。
    const paintStatic = (): void => {
      if (staticRafId !== 0) {
        return;
      }
      staticRafId = window.requestAnimationFrame(() => {
        staticRafId = 0;
        paint(0);
      });
    };

    const loop = (now: number): void => {
      rafId = window.requestAnimationFrame(loop);
      if (now - lastPaint < interval) {
        return;
      }
      lastPaint = now;
      paint((now - origin) / 1000);
    };

    // 启动与暂停只从 observer / 事件回调里触发，避免在 effect 体内同步 setState。
    const sync = (): void => {
      const shouldRun = animated && inView && !document.hidden;
      if (shouldRun) {
        if (rafId === 0) {
          origin = window.performance.now();
          lastPaint = origin;
          rafId = window.requestAnimationFrame(loop);
          setIsRunning(true);
        }
        return;
      }
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
        setIsRunning(false);
      }
      if (!animated) {
        paintStatic();
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      // 回调里直接写 canvas.width/height 会立刻触发下一轮通知，
      // 浏览器因此报「ResizeObserver loop completed with undelivered notifications」。
      // 推到下一帧再改尺寸，让观察与写入落在不同时刻。
      window.requestAnimationFrame(() => {
        measure();
        if (!animated) {
          paintStatic();
        }
      });
    });
    resizeObserver.observe(canvas);

    const intersectionObserver = new IntersectionObserver((entries) => {
      const entry = entries[0];
      inView = entry !== undefined && entry.isIntersecting;
      sync();
    });
    intersectionObserver.observe(canvas);

    const onVisibilityChange = (): void => {
      sync();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    measure();
    if (!animated) {
      paintStatic();
    }

    return () => {
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      if (staticRafId !== 0) {
        window.cancelAnimationFrame(staticRafId);
      }
      release?.();
    };
  }, [acquire, ariaHidden, fps, reduced]);

  return { ref, isRunning };
}
