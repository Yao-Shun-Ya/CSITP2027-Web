'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createNoise2D } from 'simplex-noise';
import { useReducedMotion } from 'motion/react';
import { useI18n } from '@/lib/i18n/provider';
import { cn } from '@/components/ui/cn';
import { VernierSlider } from './VernierSlider';

/** 灰度场的分辨率：投影到 500 px 宽的片子上，既够表现结构，又不至于每帧重算太重。 */
const FIELD_W = 400;
const FIELD_H = 250;
const DEFAULT_WIDTH = 0.55;
const DEFAULT_LEVEL = 0.5;
const DEVELOP_MS = 900;
const CURSOR_STEP = 1;

/** 窗宽窗位预设：宽窗看轮廓、标准窗看整体、窄窗看细节与噪声。 */
const PRESETS = [
  { id: 'wide', width: 0.95, level: 0.5 },
  { id: 'standard', width: 0.55, level: 0.5 },
  { id: 'narrow', width: 0.2, level: 0.34 },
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

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** 归一化椭圆半径：0 在中心，1 在椭圆边上。 */
function ellipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  return Math.hypot((x - cx) / rx, (y - cy) / ry);
}

/**
 * 一张「一眼看得出是胸片」的程序化灰度场。
 *
 * 由解析式叠出胸壁、双侧肺野、纵隔与心影、气管、脊柱、后前肋、锁骨与膈面，
 * 再加一层固定种子的颗粒与低频不均。它是**抽象结构示意图**，
 * 不是任何真实患者影像的重建，也不是公开数据集的改绘——免责声明必须保留。
 *
 * 这样做的理由：窗宽窗位这个动作只有在"看得出照的是什么"时才成立；
 * 一团噪声无论怎么调窗都只是另一团噪声。
 */
function buildField(): Float32Array {
  const noise2 = createNoise2D(mulberry32(20261214));
  const grain = mulberry32(770031);
  const field = new Float32Array(FIELD_W * FIELD_H);

  for (let y = 0; y < FIELD_H; y += 1) {
    const ny = (y + 0.5) / FIELD_H;

    for (let x = 0; x < FIELD_W; x += 1) {
      const nx = (x + 0.5) / FIELD_W;

      // 胸廓：圆肩、中段最宽，边缘软过渡（硬边会让它看起来像一块面板）
      const halfWidth = 0.26 + 0.17 * smoothstep(0.03, 0.18, ny) - 0.02 * smoothstep(0.8, 1, ny);
      const lateral = Math.abs(nx - 0.5) / halfWidth;
      const body =
        (1 - smoothstep(0.72, 1, lateral)) *
        smoothstep(0.02, 0.1, ny) *
        (1 - smoothstep(0.88, 1, ny));

      // 肺野：上窄下宽、肺尖淡、到膈面为止，内侧被纵隔截断
      const lungField = (cx: number): number => {
        const rx = 0.132 + 0.05 * smoothstep(0.24, 0.72, ny);
        const q = Math.hypot((nx - cx) / rx, (ny - 0.44) / 0.29);
        let mask = 1 - smoothstep(0.85, 1.05, q);
        mask *= 0.25 + 0.75 * smoothstep(0.08, 0.25, ny);
        mask *= 1 - smoothstep(0.67, 0.74, ny);
        return mask * body;
      };
      const lungRaw = Math.max(lungField(0.318), lungField(0.682));

      // 纵隔 + 心影 + 主动脉结
      const mediastinumWidth = 0.036 + 0.026 * smoothstep(0.2, 0.5, ny);
      const mediastinum =
        (1 - smoothstep(mediastinumWidth, mediastinumWidth + 0.055, Math.abs(nx - 0.5))) * body;
      const heart = (1 - smoothstep(0.7, 1.04, ellipse(nx, ny, 0.466, 0.6, 0.122, 0.112))) * body;
      const aorticKnob = (1 - smoothstep(0.55, 1, ellipse(nx, ny, 0.44, 0.245, 0.04, 0.036))) * body;
      const solid = Math.max(mediastinum * 0.95, heart * 0.95, aorticKnob * 0.8);
      // 肺野不跨过纵隔：否则中间那条亮柱会被肺的黑吃掉
      const lung = lungRaw * (1 - 0.92 * solid);

      // 气管：纵隔上段的一条暗柱
      const trachea =
        (1 - smoothstep(0.014, 0.028, Math.abs(nx - 0.5))) * (1 - smoothstep(0.3, 0.4, ny)) * body;

      // 脊柱：中线窄亮柱 + 椎体节律
      const vertebra = 0.9 + 0.1 * Math.cos((ny - 0.05) * Math.PI * 2 * 15);
      const spine =
        (1 - smoothstep(0.012, 0.024, Math.abs(nx - 0.5))) * vertebra * smoothstep(0.26, 0.34, ny) * body;

      // 后肋：从肺门上方发散的同心弧，只画在肺野上
      const ribRadius = Math.hypot((nx - 0.5) / 1.02, (ny + 0.03) / 1.06);
      const ribBand = Math.exp(-((Math.sin(Math.PI * 8.4 * ribRadius - 0.7) / 0.2) ** 2));
      const ribMask = body * lung * smoothstep(0.14, 0.22, ny) * (1 - smoothstep(0.6, 0.69, ny));
      const ribs = ribBand * ribMask * (0.8 + 0.2 * smoothstep(0.25, 0.75, lateral));

      // 前肋：更平的弧，压在肺野下部
      const anteriorPhase = ny + 0.05 * Math.abs(nx - 0.5);
      const anterior =
        Math.exp(-((Math.sin(Math.PI * 6.2 * anteriorPhase + 0.8) / 0.3) ** 2)) *
        lung *
        smoothstep(0.5, 0.6, ny) *
        (1 - smoothstep(0.66, 0.73, ny));

      // 锁骨：两条向上外岔的弧
      const clavicleY = 0.135 + 0.075 * ((nx - 0.5) / 0.29) ** 2;
      const clavicle =
        Math.exp(-(((ny - clavicleY) / 0.011) ** 2)) * body * (1 - smoothstep(0.24, 0.32, Math.abs(nx - 0.5)));

      // 膈面：一条下凸的亮边（右膈更高），下方是腹部的致密区
      const domeY = 0.7 - 0.05 * Math.cos((nx - 0.5) * 3);
      const diaphragm = (1 - smoothstep(0, 0.03, Math.abs(ny - domeY))) * body;
      const abdomen = smoothstep(domeY + 0.01, domeY + 0.12, ny) * body;

      // 肺纹理：肺门附近的血管影 + 细颗粒噪声
      const hilar = Math.exp(-(((nx - 0.5) / 0.13) ** 2) - (((ny - 0.47) / 0.1) ** 2)) * lung;
      const mottling = 0.5 + 0.5 * Math.sin(nx * 34 + noise2(nx * 7, ny * 7) * 4) * Math.sin(ny * 27);
      const markings = lung * (0.018 + 0.022 * mottling) + hilar * 0.05;

      // 合成：软组织打底 → 肺野换成空气 → 纵隔/心/腹用 max 叠（相加会饱和成一团白）→ 骨骼细叠
      let density = 0.02 + body * (0.25 + 0.06 * smoothstep(0.5, 0.95, lateral));
      density -= lung * 0.17;
      density += markings;
      density += Math.max(solid, abdomen * 0.7) * 0.24;
      density -= trachea * 0.12;
      density += spine * 0.14;
      density += ribs * 0.32 + anterior * 0.1 + clavicle * 0.18;
      density += diaphragm * 0.03;
      // 片基的 heel-toe：下半张比上半张略厚
      density *= 0.95 + 0.09 * ny;

      // 颗粒与低频不均，让它有片基质感而不是矢量图
      density += (noise2(nx * 40, ny * 40) * 0.5 + 0.5) * 0.014;
      density += noise2(nx * 2.2 + 11, ny * 2.2 + 7) * 0.01;
      density += (grain() - 0.5) * 0.01;

      field[y * FIELD_W + x] = Math.min(1, Math.max(0, density));
    }
  }

  return field;
}

interface LightboxCopy {
  plateLabel: string;
  readoutLabel: string;
  density: string;
  gray: string;
  drawn: string;
  /** 读屏播报：游标位置 + 密度 + 当前显示灰阶。 */
  announce: (x: number, y: number, density: string, gray: number) => string;
}

const LIGHTBOX_COPY: Record<'zh' | 'en', LightboxCopy> = {
  zh: {
    plateLabel: '窗宽窗位演示影像：可聚焦，方向键移动十字游标，Shift + 方向键加速',
    readoutLabel: '游标读数',
    density: '密度',
    gray: '灰阶',
    drawn: '胸腔结构由程序绘出，不是任何真实影像。',
    announce: (x, y, density, gray) => `游标 X ${x} Y ${y}，密度 ${density}，显示灰阶 ${gray}`,
  },
  en: {
    plateLabel: 'Window/level demo image: focusable, arrow keys move the crosshair, Shift speeds it up',
    readoutLabel: 'Cursor',
    density: 'density',
    gray: 'gray',
    drawn: 'The chest anatomy is drawn procedurally; it is not a real image.',
    announce: (x, y, density, gray) => `Cursor X ${x} Y ${y}, density ${density}, display gray ${gray}`,
  },
};

export interface HeroLightboxProps {
  className?: string;
}

/**
 * 首屏主视觉：灯箱上的一张程序化胸片 + 窗宽窗位 + 可拖的测量游标。
 *
 * 窗宽窗位是影像科医生每天在做的事：同一张片子，换一个窗宽窗位，看到的东西就不一样。
 * 这正好是本项目命题的视觉版——同一个数字，换一个口径，结论就变了。
 *
 * 画面是 Canvas 2D 实时按窗宽窗位重算的灰度映射，不依赖 WebGL；
 * 游标除了拖，也能聚焦后用方向键走（读屏会读出游标位置与当前灰阶）。
 */
export function HeroLightbox({ className }: HeroLightboxProps): ReactNode {
  const { t, locale } = useI18n();
  const copy = LIGHTBOX_COPY[locale === 'en' ? 'en' : 'zh'];
  const reduced = useReducedMotion() === true;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const offscreenRef = useRef<HTMLCanvasElement | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);
  const dragging = useRef(false);

  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [level, setLevel] = useState(DEFAULT_LEVEL);
  const [cursor, setCursor] = useState({ x: 46, y: 33 });
  const [measuring, setMeasuring] = useState(false);

  const field = useMemo(() => buildField(), []);

  const low = level - width / 2;
  const high = level + width / 2;

  /** 密度 → 显示灰阶：窗 [low, high] 之外一律压到 0 / 255。 */
  const toGray = useCallback(
    (density: number): number => {
      const mapped = (density - low) / (high - low);
      return mapped <= 0 ? 0 : mapped >= 1 ? 255 : Math.round(mapped * 255);
    },
    [high, low],
  );

  /** 游标处的原始密度与当前显示灰阶——同一像素，换个窗就是另一个数。 */
  const cursorSample = useMemo(() => {
    const x = Math.min(FIELD_W - 1, Math.max(0, Math.round((cursor.x / 100) * (FIELD_W - 1))));
    const y = Math.min(FIELD_H - 1, Math.max(0, Math.round((cursor.y / 100) * (FIELD_H - 1))));
    const density = field[y * FIELD_W + x] ?? 0;

    return { density, gray: toGray(density) };
  }, [cursor.x, cursor.y, field, toGray]);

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

    // 窗宽窗位 → 显示灰阶：把 [窗位-窗宽/2, 窗位+窗宽/2] 线性映射到 0–255。
    const lut = new Uint8ClampedArray(256);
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
      const gray = lut[Math.round((field[index] ?? 0) * 255)] ?? 0;
      const offset = index * 4;
      data[offset] = gray;
      data[offset + 1] = gray;
      data[offset + 2] = gray;
      data[offset + 3] = 255;
    }

    offCtx.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(offscreen, 0, 0, canvas.width, canvas.height);
  }, [field, high, low]);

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

  // 键盘与指针等价：方向键移动十字游标，Shift 加速。触屏与键盘都能读到同一个读数。
  const onPlateKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const step = event.shiftKey ? CURSOR_STEP * 5 : CURSOR_STEP;
    const deltas: Record<string, readonly [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const delta = deltas[event.key];
    if (delta === undefined) {
      return;
    }
    event.preventDefault();
    setCursor((previous) => ({
      x: Math.min(100, Math.max(0, previous.x + delta[0])),
      y: Math.min(100, Math.max(0, previous.y + delta[1])),
    }));
  };

  return (
    <div className={cn('surface-film grain flex flex-col overflow-hidden', className)}>
      <div
        ref={wrapperRef}
        role="application"
        tabIndex={0}
        aria-label={copy.plateLabel}
        onPointerDown={onPointerDown}
        onPointerMove={updateFromPointer}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onPlateKeyDown}
        className={cn(
          'relative aspect-[16/10] w-full cursor-crosshair touch-none',
          'focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
        )}
      >
        <canvas ref={canvasRef} aria-hidden="true" className="size-full" />

        {/* 灯：指针在片子上移动时，一盏灯跟着照过来。 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(320px circle at var(--plate-x, 50%) var(--plate-y, 42%), rgb(255 255 255 / 0.13), transparent 62%)',
          }}
        />

        {/* 入场扫描线：只扫一次。 */}
        <span
          aria-hidden="true"
          className="scanline-once pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-white/20 to-transparent"
        />

        {/* DICOM 风格的角标读数：位置 + 原始密度 + 当前显示灰阶。 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-2 left-2 flex flex-col gap-0.5 border border-film-line bg-film/70 px-1.5 py-1"
        >
          <span className="label-num text-film-fg">
            {copy.readoutLabel} X {cursor.x.toFixed(0)} Y {cursor.y.toFixed(0)}
          </span>
          <span className="label-num text-film-fg-muted">
            {copy.density} {cursorSample.density.toFixed(2)} · {copy.gray} {cursorSample.gray}
          </span>
        </div>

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

      {/* 读屏：游标位置与灰阶变化实时播报，键盘用户不必靠眼睛猜。 */}
      <p className="sr-only" aria-live="polite">
        {copy.announce(
          Math.round(cursor.x),
          Math.round(cursor.y),
          cursorSample.density.toFixed(2),
          cursorSample.gray,
        )}
      </p>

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
            surface="film"
            format={(current) => `${Math.round(current * 100)}`}
            onChange={setLevel}
          />
        </div>

        <p className="text-sm leading-relaxed text-film-fg">{caption}</p>
        {/* 提示、免责、说明是三件事，必须各自成句：
            早前三段用空格拼在一行，渲染出来是「…非本项目数据片上的胸腔结构…」，
            「示意图」「非真实影像」各说两遍。 */}
        <p className="text-xs leading-relaxed text-film-fg-muted">{t('lightbox.hint')}</p>
        <p className="text-xs leading-relaxed text-film-fg-muted">
          {t('lightbox.disclaimer')}
          <span aria-hidden="true">　</span>
          {copy.drawn}
        </p>
      </div>
    </div>
  );
}
HeroLightbox.displayName = 'HeroLightbox';
