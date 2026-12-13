'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createNoise2D } from 'simplex-noise';
import { useReducedMotion } from 'motion/react';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/components/ui/cn';
import { VernierSlider } from './VernierSlider';

/** 灰度场的分辨率：够表现结构，又让每帧重算成本可忽略。 */
const FIELD_W = 240;
const FIELD_H = 150;
const DEFAULT_WIDTH = 0.55;
const DEFAULT_LEVEL = 0.5;
const DEVELOP_MS = 900;

const PRESETS = [
  { id: 'wide', width: 0.95, level: 0.5 },
  { id: 'standard', width: 0.55, level: 0.5 },
  { id: 'narrow', width: 0.2, level: 0.54 },
] as const;

type PresetId = (typeof PRESETS)[number]['id'];

const PRESET_LABEL_KEY: Record<PresetId, 'lightbox.preset.wide' | 'lightbox.preset.standard' | 'lightbox.preset.narrow'> = {
  wide: 'lightbox.preset.wide',
  standard: 'lightbox.preset.standard',
  narrow: 'lightbox.preset.narrow',
};

/** 固定种子：每次挂载看到的是同一张片子，避免视觉抖动。 */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state += 0x6d2b79f5;
    let result = Math.imul(state ^ (state >>> 15), 1 | state);
    result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 程序化灰度场：低频起伏 + 细节噪声 + 一组肋骨样的周期带 + 一条中轴亮带 + 暗角。
 * 它是抽象结构，不是任何真实影像的重建。
 */
function buildField(): Uint8Array {
  const noise = createNoise2D(mulberry32(20261124));
  const raw = new Float32Array(FIELD_W * FIELD_H);
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;

  for (let y = 0; y < FIELD_H; y += 1) {
    for (let x = 0; x < FIELD_W; x += 1) {
      const nx = x / FIELD_W;
      const ny = y / FIELD_H;
      const low = noise(nx * 2.2, ny * 2.2) * 0.5 + 0.5;
      const detail = noise(nx * 9, ny * 9) * 0.5 + 0.5;
      const bend = Math.sin(nx * Math.PI) * 0.06;
      const rib = 0.5 + 0.5 * Math.sin((ny - bend) * Math.PI * 2 * 7);
      const spine = Math.exp(-(((nx - 0.5) / 0.045) ** 2));
      const vignette = 1 - Math.min(1, ((nx - 0.5) ** 2 + (ny - 0.5) ** 2) * 2.4);
      const value =
        (0.34 * low + 0.2 * detail + 0.26 * rib * (0.4 + 0.6 * low) + 0.38 * spine) *
        (0.45 + 0.55 * vignette);

      raw[y * FIELD_W + x] = value;
      if (value < min) {
        min = value;
      }
      if (value > max) {
        max = value;
      }
    }
  }

  const span = max - min === 0 ? 1 : max - min;
  const field = new Uint8Array(FIELD_W * FIELD_H);
  for (let index = 0; index < raw.length; index += 1) {
    field[index] = Math.round(((raw[index] ?? 0) - min) / span * 255);
  }

  return field;
}

export interface HeroLightboxProps {
  className?: string;
}

/**
 * 首屏主视觉：灯箱上的一张程序化影像 + 窗宽窗位 + 可拖的测量游标。
 *
 * 窗宽窗位是影像科医生每天在做的事：同一张片子，换一个窗宽窗位，看到的东西就不一样。
 * 这正好是本项目命题的视觉版——同一个数字，换一个口径，结论就变了。
 *
 * 画面是 Canvas 2D 实时按窗宽窗位重算的灰度映射，不依赖 WebGL，
 * 因此低算力设备看到的也是完整构图，而不是一块纯色背景。
 */
export function HeroLightbox({ className }: HeroLightboxProps): ReactNode {
  const { t } = useI18n();
  const reduced = useReducedMotion() === true;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);
  const dragging = useRef(false);

  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [level, setLevel] = useState(DEFAULT_LEVEL);
  const [cursor, setCursor] = useState({ x: 62, y: 46 });
  const [measuring, setMeasuring] = useState(false);

  const field = useMemo(() => buildField(), []);

  const draw = useCallback((): void => {
    const canvas = canvasRef.current;
    if (canvas === null) {
      return;
    }
    const ctx = canvas.getContext('2d');
    if (ctx === null) {
      return;
    }

    let offscreen = offscreenRef.current;
    if (offscreen === null) {
      offscreen = document.createElement('canvas');
      offscreen.width = FIELD_W;
      offscreen.height = FIELD_H;
      offscreenRef.current = offscreen;
    }
    const offCtx = offscreen.getContext('2d');
    if (offCtx === null) {
      return;
    }

    // 窗宽窗位 → 查找表：把 [窗位-窗宽/2, 窗位+窗宽/2] 线性映射到 0–255。
    const lut = new Uint8ClampedArray(256);
    const low = level - width / 2;
    const high = level + width / 2;
    for (let index = 0; index < 256; index += 1) {
      const mapped = (index / 255 - low) / (high - low);
      lut[index] = mapped <= 0 ? 0 : mapped >= 1 ? 255 : Math.round(mapped * 255);
    }

    let image = imageDataRef.current;
    if (image === null) {
      image = new ImageData(FIELD_W, FIELD_H);
      imageDataRef.current = image;
    }
    const data = image.data;
    for (let index = 0; index < field.length; index += 1) {
      const gray = lut[field[index] ?? 0] ?? 0;
      const offset = index * 4;
      data[offset] = gray;
      data[offset + 1] = gray;
      data[offset + 2] = gray;
      data[offset + 3] = 255;
    }

    offCtx.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(offscreen, 0, 0, canvas.width, canvas.height);
  }, [field, level, width]);

  // 尺寸：按 DPR 放大，上限 2，避免高密度屏上无谓地画四倍像素。
  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (wrapper === null || canvas === null) {
      return;
    }

    const apply = (): void => {
      const rect = wrapper.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * ratio));
      canvas.height = Math.max(1, Math.round(rect.height * ratio));
      draw();
    };

    const observer = new ResizeObserver(() => {
      window.requestAnimationFrame(apply);
    });
    observer.observe(wrapper);
    apply();

    return () => {
      observer.disconnect();
    };
  }, [draw]);

  useEffect(() => {
    draw();
  }, [draw]);

  // 入场：窗宽从最宽收到默认值，像片子在灯箱上显影。只播一次，不是呼吸动画。
  useEffect(() => {
    if (reduced) {
      return;
    }

    let rafId = 0;
    const start = window.performance.now();
    const from = 1;
    const to = DEFAULT_WIDTH;

    const tick = (now: number): void => {
      const progress = Math.min(1, (now - start) / DEVELOP_MS);
      const eased = 1 - (1 - progress) ** 3;
      setWidth(from + (to - from) * eased);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [reduced]);

  const applyPreset = (id: PresetId): void => {
    const target = PRESETS.find((item) => item.id === id);
    if (target === undefined) {
      return;
    }
    setWidth(target.width);
    setLevel(target.level);
  };

  const activePreset =
    PRESETS.find((item) => Math.abs(item.width - width) < 0.006 && Math.abs(item.level - level) < 0.006)?.id ??
    null;

  const caption =
    width >= 0.75
      ? t('lightbox.caption.wide')
      : width <= 0.3
        ? t('lightbox.caption.narrow')
        : t('lightbox.caption.standard');

  // 灯与测量游标：指针在片子上移动时，灯跟着走；按下即开始拖游标。
  const updateFromPointer = (event: PointerEvent<HTMLDivElement>): void => {
    const host = event.currentTarget;
    const rect = host.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return;
    }
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    host.style.setProperty('--plate-x', `${x.toFixed(1)}px`);
    host.style.setProperty('--plate-y', `${y.toFixed(1)}px`);

    if (dragging.current) {
      setCursor({
        x: Math.min(100, Math.max(0, (x / rect.width) * 100)),
        y: Math.min(100, Math.max(0, (y / rect.height) * 100)),
      });
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    dragging.current = true;
    setMeasuring(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    updateFromPointer(event);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    dragging.current = false;
    setMeasuring(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div className={cn('surface-film grain flex flex-col overflow-hidden', className)}>
      <div
        ref={wrapperRef}
        onPointerDown={onPointerDown}
        onPointerMove={updateFromPointer}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="relative aspect-[16/10] w-full cursor-crosshair touch-none"
      >
        <canvas ref={canvasRef} aria-hidden="true" className="size-full" />

        {/* 灯：指针在片子上移动时，一盏灯跟着照过来。 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(340px circle at var(--plate-x, 60%) var(--plate-y, 40%), rgb(255 255 255 / 0.16), transparent 64%)',
          }}
        />

        {/* 入场扫描线：只扫一次。 */}
        <span
          aria-hidden="true"
          className="scanline-once pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-white/20 to-transparent"
        />

        <svg
          aria-hidden="true"
          viewBox="0 0 160 100"
          preserveAspectRatio="xMidYMid meet"
          className="pointer-events-none absolute inset-0 size-full text-brand"
        >
          <g
            stroke="currentColor"
            strokeWidth={1}
            fill="none"
            vectorEffect="non-scaling-stroke"
            className="mark-breathe"
          >
            <path d="M6 10h6M9 7v6M148 10h6M151 7v6M6 90h6M9 87v6M148 90h6M151 87v6" />
          </g>
          <g stroke="currentColor" strokeWidth={1} fill="none" vectorEffect="non-scaling-stroke">
            <path
              d={`M${cursor.x.toFixed(1)} 12v76M${(cursor.x - 3).toFixed(1)} 12h6M${(cursor.x - 3).toFixed(1)} 88h6`}
              opacity={measuring ? 1 : 0.7}
            />
            <path
              d={`M14 ${cursor.y.toFixed(1)}h132M14 ${(cursor.y - 3).toFixed(1)}v6M146 ${(cursor.y - 3).toFixed(1)}v6`}
              opacity={measuring ? 1 : 0.7}
            />
            <circle cx={cursor.x} cy={cursor.y} r={5} />
          </g>
        </svg>

        {/* 测量读数：跟着游标走 */}
        <span
          aria-hidden="true"
          style={{ left: `${cursor.x.toFixed(1)}%`, top: `${cursor.y.toFixed(1)}%` }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-[140%] rounded-xs border border-brand/50 bg-film/80 px-1.5 py-0.5"
        >
          <span className="label-num whitespace-nowrap text-brand">
            X {cursor.x.toFixed(1)} · Y {cursor.y.toFixed(1)}
          </span>
        </span>
      </div>

      <div className="flex flex-col gap-4 border-t border-film-line p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow text-film-fg-muted">{t('lightbox.preset')}</span>
          {PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={activePreset === item.id}
              onClick={() => {
                applyPreset(item.id);
              }}
              className={cn(
                'pressable rounded-sm border px-2 py-1 text-xs transition-colors duration-fast',
                'focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                '[@media(pointer:coarse)]:min-h-11',
                activePreset === item.id
                  ? 'border-brand bg-brand/15 text-brand'
                  : 'border-film-line text-film-fg-muted hover:border-brand/60 hover:text-film-fg',
              )}
            >
              {t(PRESET_LABEL_KEY[item.id])}
            </button>
          ))}
          <span className="eyebrow ml-auto text-film-fg-muted">{t('lightbox.measure')}</span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <VernierSlider
            label={t('lightbox.window')}
            value={width}
            min={0.1}
            max={1}
            step={0.01}
            snaps={PRESETS.map((item) => item.width)}
            surface="film"
            format={(current) => `${Math.round(current * 100)}`}
            onChange={setWidth}
          />
          <VernierSlider
            label={t('lightbox.level')}
            value={level}
            min={0.2}
            max={0.8}
            step={0.01}
            format={(current) => `${Math.round(current * 100)}`}
            surface="film"
            onChange={setLevel}
          />
        </div>

        <p className="text-sm leading-relaxed text-film-fg">{caption}</p>
        <p className="text-xs leading-relaxed text-film-fg-muted">
          {t('lightbox.hint')} {t('lightbox.disclaimer')}
        </p>
      </div>
    </div>
  );
}
HeroLightbox.displayName = 'HeroLightbox';
