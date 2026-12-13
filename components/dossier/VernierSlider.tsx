'use client';

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { cn } from '@/components/ui/cn';

export interface VernierSliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  label: string;
  /** 读数气泡里的格式化。 */
  format?: (value: number) => string;
  /** 轨道上的刻度数量。 */
  ticks?: number;
  /** 磁吸点：游标靠近时吸住并轻震一下。 */
  snaps?: number[];
  tone?: 'brand' | 'accent';
  /** 轨道所在的表面：page 是普通页面，film 是深色片基（刻度与游标要换色）。 */
  surface?: 'page' | 'film';
  className?: string;
}

const SNAP_THRESHOLD = 0.035;

/**
 * 游标卡尺拖动条。
 *
 * 不用原生 range：原生控件没有刻度、没有读数、没有磁吸，也没法让游标带弹簧。
 * 这里自绘轨道与刻度，游标位置走弹簧插值（拖动时跟手、松手时回弹），
 * 靠近磁吸点会吸住并轻震，读数气泡跟随游标并在拖动时放大。
 *
 * 键盘与触屏等价：role="slider" + 方向键 / Home / End / PageUp / PageDown。
 */
export function VernierSlider({
  value,
  min,
  max,
  step = 0.01,
  onChange,
  label,
  format,
  ticks = 24,
  snaps = [],
  tone = 'brand',
  surface = 'page',
  className,
}: VernierSliderProps): ReactNode {
  const reduced = useReducedMotion() === true;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragging = useRef(false);
  const labelId = useId();
  const [active, setActive] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);

  const span = max - min === 0 ? 1 : max - min;
  const ratio = (value - min) / span;
  const ratioMotion = useMotionValue(ratio);
  const smooth = useSpring(ratioMotion, { stiffness: 320, damping: 30, mass: 0.3 });
  const left = useTransform(smooth, (current) => `${(current * 100).toFixed(2)}%`);

  useEffect(() => {
    ratioMotion.set(ratio);
  }, [ratio, ratioMotion]);

  const commit = useCallback(
    (nextRatio: number): void => {
      const clamped = Math.min(1, Math.max(0, nextRatio));
      let snapped = clamped;

      for (const snap of snaps) {
        const snapRatio = (snap - min) / span;
        if (Math.abs(clamped - snapRatio) < SNAP_THRESHOLD) {
          snapped = snapRatio;
          setPulseKey((key) => key + 1);
          break;
        }
      }

      const raw = min + snapped * span;
      const stepped = Math.round(raw / step) * step;
      onChange(Number(Math.min(max, Math.max(min, stepped)).toFixed(4)));
    },
    [max, min, onChange, snaps, span, step],
  );

  const updateFromClientX = useCallback(
    (clientX: number): void => {
      const track = trackRef.current;
      if (track === null) {
        return;
      }
      const rect = track.getBoundingClientRect();
      if (rect.width === 0) {
        return;
      }
      commit((clientX - rect.left) / rect.width);
    },
    [commit],
  );

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    dragging.current = true;
    setActive(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    updateFromClientX(event.clientX);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (dragging.current) {
      updateFromClientX(event.clientX);
    }
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    dragging.current = false;
    setActive(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const big = step * 10;
    const map: Record<string, number> = {
      ArrowRight: step,
      ArrowUp: step,
      ArrowLeft: -step,
      ArrowDown: -step,
      PageUp: big,
      PageDown: -big,
    };

    if (event.key === 'Home') {
      event.preventDefault();
      onChange(min);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      onChange(max);
      return;
    }

    const delta = map[event.key];
    if (delta === undefined) {
      return;
    }
    event.preventDefault();
    onChange(Number(Math.min(max, Math.max(min, value + delta)).toFixed(4)));
  };

  const display = format === undefined ? value.toFixed(2) : format(value);
  const toneClass = tone === 'accent' ? 'text-accent' : 'text-brand';
  const onFilm = surface === 'film';
  const labelClass = onFilm ? 'text-film-fg-muted' : 'text-fg-subtle';
  const railClass = onFilm ? 'bg-film-line' : 'bg-line';
  const tickIdleClass = onFilm ? 'bg-film-fg-muted' : 'bg-line-strong';
  const cursorClass = onFilm ? 'border-brand bg-film' : 'border-brand bg-surface';

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span id={labelId} className={cn('eyebrow', labelClass)}>
          {label}
        </span>
        <span className={cn('label-num', toneClass)}>{display}</span>
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Number(value.toFixed(4))}
        aria-valuetext={display}
        data-dragging={active ? 'true' : 'false'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className={cn(
          'group relative flex h-11 cursor-ew-resize touch-none items-center select-none',
          'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
        )}
      >
        {/* 轨道底线 */}
        <span aria-hidden="true" className={cn('absolute inset-x-0 top-1/2 h-px -translate-y-1/2', railClass)} />

        {/* 刻度：走过的部分点亮 */}
        {Array.from({ length: ticks + 1 }, (_, index) => {
          const tickRatio = index / ticks;
          const passed = tickRatio <= ratio + 0.001;
          const major = index % 4 === 0;
          return (
            <span
              key={index}
              aria-hidden="true"
              style={{ left: `${(tickRatio * 100).toFixed(2)}%` }}
              className={cn(
                'absolute top-1/2 w-px -translate-x-1/2 -translate-y-1/2 transition-colors duration-fast',
                major ? 'h-3.5' : 'h-2',
                passed ? 'bg-brand' : tickIdleClass,
              )}
            />
          );
        })}

        {/* 已走过的测量线 */}
        <motion.span
          aria-hidden="true"
          style={{ scaleX: smooth }}
          className="absolute inset-x-0 top-1/2 h-px origin-left -translate-y-1/2 bg-brand"
        />

        {/* 游标 + 读数气泡 */}
        <motion.span style={{ left }} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2">
          <motion.span
            key={pulseKey}
            initial={reduced ? false : { scale: 1.5 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'vernier-cursor block h-7 w-3 rounded-xs border transition-shadow duration-fast',
              cursorClass,
              active && 'shadow-[0_0_0_1px_var(--brand),0_0_24px_-4px_var(--brand)]',
            )}
          />
          <motion.span
            aria-hidden="true"
            initial={false}
            animate={{ opacity: active ? 1 : 0, y: active ? -10 : -4, scale: active ? 1 : 0.9 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 rounded-xs border border-brand/40 px-1.5 py-0.5',
              onFilm ? 'bg-film' : 'bg-surface',
            )}
          >
            <span className={cn('label-num whitespace-nowrap', toneClass)}>{display}</span>
          </motion.span>
        </motion.span>
      </div>
    </div>
  );
}
VernierSlider.displayName = 'VernierSlider';
