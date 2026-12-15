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
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { GridBackdrop } from '@/components/art/GridBackdrop';
import { readToken } from '@/components/art/readToken';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ProgressRing } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/components/ui/cn';
import { formatNumber } from '@/components/viz/shared';
import type { Locale } from '@/lib/i18n/config';

/* ───────────────────────────────────────────────────────────────────────
   四个实验台共用的小工具
   ─────────────────────────────────────────────────────────────────────── */

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const SPRING = { stiffness: 260, damping: 24 } as const;
const TICKS = 8;

/**
 * 实验台自己的文案（中英双份）。
 * 通用词（验证范围、复位、出处）走 messages/*.json；这里只放实验台内部随数值变化的句子，
 * 交付说明里会列出建议迁回 messages 的键。
 */
const LAB_COPY: Record<
  Locale,
  {
    gridCaption: string;
    gridAria: (lit: string, max: string) => string;
    r1Footer: (blind: string, total: string) => string;
    r2DeltaNote: string;
    r2Status: (state: 'below' | 'between' | 'above') => string;
    r2Desc: (blank: string, real: string) => string;
    r2Aria: (blank: string, real: string) => string;
    r2Title: (blank: string, real: string) => string;
    r3CiNote: (lo: string, hi: string, unit: string) => string;
    r3PosNote: string;
    r3PrecisionNote: string;
    r3PanelAria: (title: string, from: string, to: string, unit: string) => string;
    r3PanelDesc: (title: string, from: string, to: string, unit: string, xLabel: string) => string;
    r4Footer: (ratio: string) => string;
    r4Status: (mode: string) => string;
  }
> = {
  zh: {
    gridCaption: '每个方格是一张输入图像，颜色代表模型给出的答案',
    gridAria: (lit, max) =>
      `图像与答案分布：每个方格是一张输入图像，颜色代表模型给出的答案；当前点亮 ${lit} 张图像，答案种类上限为 ${max} 种。`,
    r1Footer: (blind, total) => `${blind}/${total} 个模型落入这个区间：分母涨到上千，答案空间仍停在这个量级。`,
    r2DeltaNote: '两个零模型之间的差（real–real 减空白），与阈值无关；阈值只决定它们分居两侧还是落在同侧。',
    r2Status: (state) =>
      state === 'below'
        ? '阈值低于两条读数：两者都算「低一致」。'
        : state === 'above'
          ? '阈值高于两条读数：两者都算「高一致」。'
          : '阈值落在两条读数之间：空白与零模型被区分开，差值此刻可解释。',
    r2Desc: (blank, real) =>
      `两条横条共用 0–1 的 Jaccard 横轴；空白对照 ${blank}，real–real 零模型 ${real}。游标随阈值移动，两条读数落到同一侧时差值不再可解释。`,
    r2Aria: (blank, real) => `${blank} 与 ${real} 在同一 Jaccard 刻度上的对比`,
    r2Title: (blank, real) => `${blank} 与 ${real} 的 Jaccard 对比`,
    r3CiNote: (lo, hi, unit) => `区间 [${lo}, ${hi}] ${unit}`.trim(),
    r3PosNote: '阳性判读率同步上移。',
    r3PrecisionNote: '精确率反向下降。',
    r3PanelAria: (title, from, to, unit) => `${title}随对比度降低程度变化的曲线：从 ${from} 到 ${to} ${unit}`,
    r3PanelDesc: (title, from, to, unit, xLabel) =>
      `纵轴 ${title}（${from}–${to} ${unit}），横轴${xLabel}。游标随滑块移动，读数在面板上方同步更新。`,
    r4Footer: (ratio) => `两个读数同时跳变，变化倍数 ${ratio}×：指标变化来自输出模式切换，而不是数值精度本身。`,
    r4Status: (mode) => `当前输出模式：${mode}`,
  },
  en: {
    gridCaption: 'Each square is one input image; its colour is the answer the model gave',
    gridAria: (lit, max) =>
      `Image–answer distribution: each square is one input image and its colour is the model's answer; ${lit} images are lit, with at most ${max} distinct answers.`,
    r1Footer: (blind, total) =>
      `${blind} of ${total} models fall in this range: the denominator grows into the thousands while the answer space stays at this order of magnitude.`,
    r2DeltaNote: 'The gap between the two null models (real–real minus blank) is independent of the threshold; the threshold only decides whether they sit on the same side.',
    r2Status: (state) =>
      state === 'below'
        ? 'Threshold below both readouts: both count as low agreement.'
        : state === 'above'
          ? 'Threshold above both readouts: both count as high agreement.'
          : 'Threshold sits between the two readouts: blank and null are separated, so the gap is interpretable here.',
    r2Desc: (blank, real) =>
      `Both bars share a 0–1 Jaccard axis; blank control ${blank}, real-vs-real null ${real}. The cursor follows the threshold, and once both readouts fall on the same side the gap is no longer interpretable.`,
    r2Aria: (blank, real) => `Comparison of ${blank} and ${real} on the same Jaccard scale`,
    r2Title: (blank, real) => `${blank} versus ${real} Jaccard comparison`,
    r3CiNote: (lo, hi, unit) => `interval [${lo}, ${hi}]${unit.length === 0 ? '' : ` ${unit}`}`,
    r3PosNote: 'The positive-call rate shifts up at the same time.',
    r3PrecisionNote: 'Precision falls in the opposite direction.',
    r3PanelAria: (title, from, to, unit) =>
      `Curve of ${title} against contrast reduction: from ${from} to ${to} ${unit}`,
    r3PanelDesc: (title, from, to, unit, xLabel) =>
      `Vertical axis ${title} (${from}–${to} ${unit}), horizontal axis ${xLabel}. The cursor follows the slider and the readout above the panel updates with it.`,
    r4Footer: (ratio) =>
      `Both readouts jump together, a ${ratio}× change: the metric moves with the output mode, not with numeric precision itself.`,
    r4Status: (mode) => `Current output mode: ${mode}`,
  },
};

/** 读数格式化：整数不带小数，小数按给定位数。 */
function formatReadout(value: number, decimals: number): string {
  return formatNumber(value, decimals);
}

/** 「验证范围」：强度差异是四项反转之间最重要的一条区别，所以每条卡片都单独给一行。 */
export interface ReversalScope {
  level: 'full' | 'partial';
  /** 冒号前的强度短语，例如「全六模型验证」。 */
  label: string;
  /** 冒号后的覆盖范围。 */
  note: string;
}

/**
 * 读数标签：直接订阅 motion value 写 textContent，
 * 这样滑块拖动时不触发任何 React 重渲染，INP 才是真的低。
 */
function LiveReadout({
  source,
  decimals,
  unit,
  className,
}: {
  source: MotionValue<number>;
  decimals: number;
  unit: string;
  className?: string;
}): ReactNode {
  const ref = useRef<HTMLSpanElement>(null);

  useMotionValueEvent(source, 'change', (latest) => {
    if (ref.current !== null) {
      ref.current.textContent = formatReadout(latest, decimals);
    }
  });

  return (
    <span className={cn('font-mono tabular', className)}>
      <span ref={ref}>{formatReadout(source.get(), decimals)}</span>
      {unit.length > 0 ? <span className="ml-1 text-fg-muted">{unit}</span> : null}
    </span>
  );
}

export interface LabSliderProps {
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  decimals: number;
  /** 0–1 的归一化进度；所有读数都从它派生。 */
  progress: MotionValue<number>;
  /** 初始值（复位用）。 */
  initialValue: number;
  resetLabel: string;
  /**
   * 额外挂到 aria-describedby 的说明（例如 R2 的「阈值落在两条读数之间」状态句）。
   * 状态句仍会随拖动实时更新，但只在跨区时通过 role="status" 播报一次，避免逐键刷屏。
   */
  describedBy?: string;
}

/**
 * 实验台滑块：原生 range 没有刻度与单位，自绘一条即可。
 *
 * 三条硬约束：
 * 1) 拖动只改 motion value，不 setState —— 拖 1,500 帧也只有 canvas 重画，没有整页重渲；
 * 2) 方向键 / Home / End / PageUp / PageDown 与触屏等价，`aria-valuetext` 始终带单位；
 * 3) 触摸热区 44 px（轨道只有 2 px 高，但热区是整个 h-11 容器）。
 */
function LabSlider({
  label,
  hint,
  min,
  max,
  step,
  unit,
  decimals,
  progress,
  initialValue,
  resetLabel,
  describedBy,
}: LabSliderProps): ReactNode {
  const labelId = useId();
  const hintId = useId();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const valueRef = useRef<HTMLSpanElement | null>(null);
  const dragging = useRef(false);
  const [active, setActive] = useState(false);

  const span = max - min === 0 ? 1 : max - min;
  const initialRatio = (initialValue - min) / span;
  const cursorLeft = useTransform(progress, (ratio) => `${(ratio * 100).toFixed(2)}%`);
  const fillScale = useTransform(progress, (ratio) => ratio);

  /** 步长对应的小数位：避免 0.001 步长累加出 0.30000000000000004 这类 aria 值。 */
  const stepDigits = Math.max(0, Math.min(6, Math.ceil(-Math.log10(step))));
  const quantize = useCallback(
    (ratio: number): number => {
      const raw = min + ratio * span;
      const stepped = Math.round(raw / step) * step;
      const clamped = Math.min(max, Math.max(min, stepped));

      return Number(clamped.toFixed(stepDigits));
    },
    [max, min, span, step, stepDigits],
  );
  const formatValue = useCallback(
    (value: number): string => {
      const text = formatReadout(value, decimals);

      return unit.length === 0 ? text : `${text} ${unit}`;
    },
    [decimals, unit],
  );

  /**
   * 把滑块当前值同时写进：标题里的视觉数值、aria-valuenow、aria-valuetext。
   * 关键：必须订阅 progress 的 change；只在挂载时调用一次会让读屏值永远停在初值。
   * 直接写 DOM 而不 setState，拖动 1,500 帧也不会触发整页重渲染。
   */
  const syncValue = useCallback(
    (ratio: number): void => {
      const value = quantize(ratio);
      const withUnit = formatValue(value);

      if (valueRef.current !== null) {
        valueRef.current.textContent = withUnit;
      }
      if (trackRef.current !== null) {
        trackRef.current.setAttribute('aria-valuenow', String(value));
        trackRef.current.setAttribute('aria-valuetext', withUnit);
      }
    },
    [formatValue, quantize],
  );

  useMotionValueEvent(progress, 'change', syncValue);
  useEffect(() => {
    syncValue(progress.get());
  }, [progress, syncValue]);

  // 再渲染（例如 R2 的播报 state 变化）时用 progress 当前值，不能退回 initialValue。
  const renderedValue = quantize(progress.get());
  const renderedText = formatValue(renderedValue);
  const describedByIds = describedBy === undefined ? hintId : `${hintId} ${describedBy}`;

  const commitRatio = useCallback(
    (ratio: number): void => {
      progress.set(Math.min(1, Math.max(0, ratio)));
    },
    [progress],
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
      commitRatio((clientX - rect.left) / rect.width);
    },
    [commitRatio],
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
    const current = progress.get();
    const stepRatio = step / span;
    const big = Math.max(stepRatio, 0.1);

    if (event.key === 'Home') {
      event.preventDefault();
      commitRatio(0);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      commitRatio(1);
      return;
    }

    const map: Record<string, number> = {
      ArrowRight: stepRatio,
      ArrowUp: stepRatio,
      ArrowLeft: -stepRatio,
      ArrowDown: -stepRatio,
      PageUp: big,
      PageDown: -big,
    };
    const delta = map[event.key];
    if (delta === undefined) {
      return;
    }
    event.preventDefault();
    commitRatio(current + delta);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span id={labelId} className="text-sm font-medium text-fg">
          {label}
        </span>
        <span className="flex items-baseline gap-2">
          <span className="text-2xl font-semibold text-brand">
            <span ref={valueRef} className="font-mono tabular">
              {renderedText}
            </span>
          </span>
          <span className="label-num text-fg-subtle">
            {formatReadout(min, decimals)}–{formatReadout(max, decimals)}
            {unit.length === 0 ? '' : ` ${unit}`}
          </span>
          <button
            type="button"
            onClick={() => {
              commitRatio(initialRatio);
            }}
            className="label-num inline-flex min-h-6 items-center rounded-xs px-1 text-fg-subtle transition-colors duration-fast hover:text-fg [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-2"
          >
            {resetLabel}
          </button>
        </span>
      </div>

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-labelledby={labelId}
        aria-describedby={describedByIds}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={renderedValue}
        aria-valuetext={renderedText}
        aria-orientation="horizontal"
        data-dragging={active ? 'true' : 'false'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className="group relative flex h-11 cursor-ew-resize touch-pan-y items-center select-none"
      >
        {/* 轨道 */}
        <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-surface-3" />
        <motion.span
          aria-hidden="true"
          style={{ scaleX: fillScale }}
          className="absolute inset-x-0 top-1/2 h-1 origin-left -translate-y-1/2 rounded-full bg-brand"
        />

        {/* 刻度：走过的部分点亮，给「拖到哪儿了」一个参照 */}
        {Array.from({ length: TICKS + 1 }, (_, index) => {
          const tickRatio = index / TICKS;
          return (
            <span
              key={index}
              aria-hidden="true"
              style={{ left: `${(tickRatio * 100).toFixed(2)}%` }}
              className={cn(
                'absolute top-1/2 h-2 w-px -translate-x-1/2 -translate-y-1/2',
                index % 4 === 0 ? 'bg-line-strong' : 'bg-line',
              )}
            />
          );
        })}

        {/* 游标 */}
        <motion.span
          aria-hidden="true"
          style={{ left: cursorLeft }}
          className={cn(
            'absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand bg-surface',
            'shadow-card transition-shadow duration-fast',
            active && 'shadow-[0_0_0_4px_var(--brand-soft)]',
          )}
        />
      </div>

      <p id={hintId} className="text-xs leading-relaxed text-fg-muted">
        {hint}
      </p>
    </div>
  );
}

/** 读数卡：标题 + 实时数值 + 备注。数值全部来自 props，组件里不写任何量。 */
function ReadoutTile({
  label,
  source,
  decimals,
  unit,
  note,
  tone,
}: {
  label: string;
  source: MotionValue<number>;
  decimals: number;
  unit: string;
  note: string;
  tone: 'brand' | 'accent' | 'warn' | 'danger';
}): ReactNode {
  const toneText: Record<typeof tone, string> = {
    brand: 'text-brand',
    accent: 'text-accent',
    warn: 'text-warn',
    danger: 'text-danger',
  };

  return (
    <div className="surface-card flex flex-col gap-2 p-4">
      <span className="eyebrow text-fg-subtle">{label}</span>
      <p className={cn('text-2xl font-semibold sm:text-3xl', toneText[tone])}>
        <LiveReadout source={source} decimals={decimals} unit={unit} />
      </p>
      <p className="text-xs leading-relaxed text-fg-muted">{note}</p>
    </div>
  );
}

/** 每条反转卡片底部的验证范围：徽标给强度，正文给覆盖边界。 */
function ScopeRow({ scope, heading }: { scope: ReversalScope; heading: string }): ReactNode {
  return (
    <div className="flex flex-col gap-1.5 border-t border-line pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="eyebrow text-fg-subtle">{heading}</span>
        <Badge variant={scope.level === 'full' ? 'ok' : 'warn'}>{scope.label}</Badge>
      </div>
      <p className="text-xs leading-relaxed text-fg-muted">{scope.note}</p>
    </div>
  );
}

/* ───────────────────────────────────────────────────────────────────────
   R1 响应性：分母越大，答案空间越不随之扩张
   ─────────────────────────────────────────────────────────────────────── */

export interface R1Props {
  locale: Locale;
  code: string;
  title: string;
  controlLabel: string;
  controlHint: string;
  controlUnit: string;
  totalImages: number;
  distinctMin: number;
  distinctMax: number;
  identicalMinPct: number;
  identicalMaxPct: number;
  modelsBlind: number;
  modelsTotal: number;
  distinctLabel: string;
  distinctUnit: string;
  distinctNote: string;
  identicalLabel: string;
  identicalUnit: string;
  identicalNote: string;
  scope: ReversalScope;
  resetLabel: string;
  scopeHeading: string;
}

/**
 * 方格网格用 Canvas 画：上千个格子走 DOM 会拖垮首屏，
 * 而这里的重点恰恰是「格子很多、颜色很少」这个视觉事实。
 */
function AnswerGrid({
  progress,
  totalImages,
  distinctMax,
  caption,
  describe,
}: {
  progress: MotionValue<number>;
  totalImages: number;
  distinctMax: number;
  caption: string;
  describe: (lit: string, max: string) => string;
}): ReactNode {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (canvas === null || wrap === null) {
      return;
    }

    const context = canvas.getContext('2d');
    if (context === null) {
      return;
    }

    // 颜色只能从 CSS 变量解析：Canvas 不认 var()，也不能写裸色值。
    // 用 readToken()（按 <html> 的 class 缓存）而不是直接 getComputedStyle：
    // 主题切换时 class 会变，缓存随之失效；下面再挂一个 MutationObserver，
    // 保证「切到暗色」之后画布立即按新主题重绘，而不是留一屏浅色格子。
    const readPalette = (): string[] =>
      Array.from({ length: distinctMax }, (_, index) => {
        const token = index % 2 === 0 ? '--data-1' : index % 3 === 0 ? '--data-2' : '--data-3';
        return readToken(token);
      });

    let palette = readPalette();
    let idle = readToken('--surface-3');

    let width = 0;
    let height = 0;

    const resize = (): void => {
      const rect = wrap.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * ratio));
      canvas.height = Math.max(1, Math.floor(height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = (ratio: number): void => {
      context.clearRect(0, 0, width, height);

      const lit = Math.round(totalImages * ratio);
      const columns = Math.max(1, Math.round(Math.sqrt(totalImages * (width / Math.max(height, 1)))));
      const rows = Math.max(1, Math.ceil(totalImages / columns));
      const cell = Math.min(width / columns, height / rows);
      const gap = cell > 6 ? 1 : 0;
      const offsetX = (width - columns * cell) / 2;
      const offsetY = (height - rows * cell) / 2;

      for (let index = 0; index < totalImages; index += 1) {
        const column = index % columns;
        const row = Math.floor(index / columns);
        const x = offsetX + column * cell;
        const y = offsetY + row * cell;

        // 已点亮的格子按「答案编号」取色：格子再多，颜色也只有 distinctMax 种。
        const active = index < lit;
        context.fillStyle = active ? (palette[index % distinctMax] ?? idle) : idle;
        context.fillRect(x, y, Math.max(0.5, cell - gap), Math.max(0.5, cell - gap));
      }

      // 屏幕阅读器读的是这一句：格子数在变，结论不变。
      wrap.setAttribute('aria-label', describe(formatNumber(lit, 0), formatNumber(distinctMax, 0)));
    };

    resize();
    draw(progress.get());

    const observer = new ResizeObserver(() => {
      // 与 useCanvasLoop 同一个理由：回调里直接改 canvas 尺寸会触发下一轮通知，
      // 浏览器会报 ResizeObserver loop 警告。推到下一帧再改。
      window.requestAnimationFrame(() => {
        resize();
        draw(progress.get());
      });
    });
    observer.observe(wrap);

    // 主题切换 = <html> 的 class 变化 → 重新取色并重绘（否则暗色下会留一屏浅色格）。
    const themeObserver = new MutationObserver(() => {
      palette = readPalette();
      idle = readToken('--surface-3');
      window.requestAnimationFrame(() => {
        draw(progress.get());
      });
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    const unsubscribe = progress.on('change', draw);

    return () => {
      observer.disconnect();
      themeObserver.disconnect();
      unsubscribe();
    };
  }, [progress, totalImages, distinctMax, describe]);

  return (
    <div
      ref={wrapRef}
      role="img"
      aria-label={describe(formatNumber(totalImages, 0), formatNumber(distinctMax, 0))}
      className="relative h-56 w-full overflow-hidden rounded-md border border-line bg-surface-2 sm:h-72"
    >
      <canvas ref={canvasRef} aria-hidden="true" className="size-full" />
      <p className="pointer-events-none absolute inset-x-3 bottom-2 text-xs leading-relaxed font-mono text-fg-subtle">
        {caption}
      </p>
    </div>
  );
}

export function R1Lab(props: R1Props): ReactNode {
  const progress = useMotionValue(1);
  const copy = LAB_COPY[props.locale];

  const distinct = useTransform(progress, [0, 1], [props.distinctMin, props.distinctMax]);
  const identical = useTransform(progress, [0, 1], [props.identicalMaxPct, props.identicalMinPct]);

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="brand">{props.code}</Badge>
          <CardTitle>{props.title}</CardTitle>
        </div>
        <CardDescription>{props.scope.note}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <LabSlider
          label={props.controlLabel}
          hint={props.controlHint}
          min={0}
          max={props.totalImages}
          step={1}
          unit={props.controlUnit}
          decimals={0}
          progress={progress}
          initialValue={props.totalImages}
          resetLabel={props.resetLabel}
        />

        <AnswerGrid
          progress={progress}
          totalImages={props.totalImages}
          distinctMax={props.distinctMax}
          caption={copy.gridCaption}
          describe={copy.gridAria}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <ReadoutTile
            label={props.distinctLabel}
            source={distinct}
            decimals={0}
            unit={props.distinctUnit}
            note={props.distinctNote}
            tone="brand"
          />
          <ReadoutTile
            label={props.identicalLabel}
            source={identical}
            decimals={0}
            unit={props.identicalUnit}
            note={props.identicalNote}
            tone="warn"
          />
        </div>

        <p className="text-xs leading-relaxed text-fg-muted">
          {copy.r1Footer(formatNumber(props.modelsBlind, 0), formatNumber(props.modelsTotal, 0))}
        </p>

        <ScopeRow scope={props.scope} heading={props.scopeHeading} />
      </CardContent>
    </Card>
  );
}
R1Lab.displayName = 'R1Lab';

/* ───────────────────────────────────────────────────────────────────────
   R2 零模型：两个 Jaccard 必须放在同一把尺子上
   ─────────────────────────────────────────────────────────────────────── */

export interface R2Props {
  locale: Locale;
  code: string;
  title: string;
  controlLabel: string;
  controlHint: string;
  blankJaccard: number;
  realRealJaccard: number;
  /** Δnull 用登记值，不从两条读数的显示值相减，避免四舍五入后多出 0.001。 */
  deltaNull: number;
  blankLabel: string;
  blankNote: string;
  realLabel: string;
  realNote: string;
  gapLabel: string;
  gapUnit: string;
  scope: ReversalScope;
  resetLabel: string;
  scopeHeading: string;
}

const R2_VIEW_WIDTH = 1000;
const R2_BAR_HEIGHT = 28;
const R2_LABEL_WIDTH = 150;
const R2_TICK_COUNT = 4;
/** 右侧留 24 个用户单位：末刻度「1.00」居中时不被画布裁掉（此前只露出「1.」）。 */
const R2_VIEW_BOX_WIDTH = R2_VIEW_WIDTH + 24;

type R2Zone = 'below' | 'between' | 'above';

export function R2Lab(props: R2Props): ReactNode {
  const progress = useMotionValue(0.5);
  const copy = LAB_COPY[props.locale];
  const threshold = useTransform(progress, [0, 1], [0, 1]);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const statusId = useId();
  const initialThreshold = 0.5;

  const blankX = (props.blankJaccard / 1) * (R2_VIEW_WIDTH - R2_LABEL_WIDTH);
  const realX = (props.realRealJaccard / 1) * (R2_VIEW_WIDTH - R2_LABEL_WIDTH);
  const cursorX = useTransform(threshold, (value) => R2_LABEL_WIDTH + value * (R2_VIEW_WIDTH - R2_LABEL_WIDTH));

  const zoneOf = (value: number): R2Zone =>
    value < props.blankJaccard ? 'below' : value > props.realRealJaccard ? 'above' : 'between';
  const describeState = (value: number): string => copy.r2Status(zoneOf(value));

  /*
   * R2 的状态句有两个出口：
   * 1) 可见的那句 <p> 实时更新，并挂进滑块的 aria-describedby（读屏聚焦滑块时能读到当前状态）；
   * 2) 跨区（低于 / 之间 / 高于）时，用一个 260ms 防抖的 role="status" 播报一次，
   *    连续按方向键穿过区间时不会逐键刷屏。
   */
  const [announcement, setAnnouncement] = useState('');
  const zoneRef = useRef<R2Zone>(zoneOf(initialThreshold));
  const announceTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (announceTimer.current !== null) {
        window.clearTimeout(announceTimer.current);
      }
    },
    [],
  );

  useMotionValueEvent(progress, 'change', (ratio) => {
    if (statusRef.current !== null) {
      statusRef.current.textContent = describeState(ratio);
    }

    const zone = zoneOf(ratio);
    if (zone === zoneRef.current) {
      return;
    }
    zoneRef.current = zone;

    if (announceTimer.current !== null) {
      window.clearTimeout(announceTimer.current);
    }
    // 先清空再写回：同一状态句反复进入时 live region 也会重新播报。
    setAnnouncement('');
    announceTimer.current = window.setTimeout(() => {
      announceTimer.current = null;
      setAnnouncement(copy.r2Status(zone));
    }, 260);
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent">{props.code}</Badge>
          <CardTitle>{props.title}</CardTitle>
        </div>
        <CardDescription>{props.scope.note}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <LabSlider
          label={props.controlLabel}
          hint={props.controlHint}
          min={0}
          max={1}
          step={0.001}
          unit=""
          decimals={3}
          progress={progress}
          initialValue={initialThreshold}
          resetLabel={props.resetLabel}
          describedBy={statusId}
        />

        {/* 拖动时真正需要看到的是「阈值把两条读数分开了没有」，一句静态状态比三条曲线都直观。 */}
        <p ref={statusRef} id={statusId} aria-live="off" className="text-sm leading-relaxed text-fg">
          {describeState(initialThreshold)}
        </p>
        <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {announcement}
        </p>

        <svg
          role="img"
          aria-label={copy.r2Aria(props.blankLabel, props.realLabel)}
          viewBox={`0 0 ${String(R2_VIEW_BOX_WIDTH)} ${String(R2_BAR_HEIGHT * 2 + 68)}`}
          className="h-auto w-full"
        >
          <title>{copy.r2Title(props.blankLabel, props.realLabel)}</title>
          <desc>
            {copy.r2Desc(formatNumber(props.blankJaccard, 3), formatNumber(props.realRealJaccard, 3))}
          </desc>

          <text x={0} y={R2_BAR_HEIGHT * 0.7} className="fill-fg-muted text-[12px]">
            {props.blankLabel}
          </text>
          <rect
            x={R2_LABEL_WIDTH}
            y={4}
            width={Math.max(1, blankX)}
            height={R2_BAR_HEIGHT}
            rx={6}
            fill="var(--data-4)"
          />

          <text x={0} y={R2_BAR_HEIGHT * 1.7} className="fill-fg-muted text-[12px]">
            {props.realLabel}
          </text>
          <rect
            x={R2_LABEL_WIDTH}
            y={R2_BAR_HEIGHT + 8}
            width={Math.max(1, realX)}
            height={R2_BAR_HEIGHT}
            rx={6}
            fill="var(--data-1)"
          />

          <motion.line
            x1={cursorX}
            x2={cursorX}
            y1={0}
            y2={R2_BAR_HEIGHT * 2 + 16}
            stroke="var(--brand)"
            strokeWidth={2}
          />

          {/* 横轴：0–1 的刻度与轴名，读者不必猜条形长度对应的量纲 */}
          <line
            x1={R2_LABEL_WIDTH}
            x2={R2_VIEW_WIDTH}
            y1={R2_BAR_HEIGHT * 2 + 24}
            y2={R2_BAR_HEIGHT * 2 + 24}
            stroke="var(--line-strong)"
            strokeWidth={1}
          />
          {Array.from({ length: R2_TICK_COUNT + 1 }, (_, index) => {
            const ratio = index / R2_TICK_COUNT;
            const x = R2_LABEL_WIDTH + ratio * (R2_VIEW_WIDTH - R2_LABEL_WIDTH);
            return (
              <g key={`r2-tick-${String(index)}`}>
                <line
                  x1={x}
                  x2={x}
                  y1={R2_BAR_HEIGHT * 2 + 24}
                  y2={R2_BAR_HEIGHT * 2 + 30}
                  stroke="var(--line-strong)"
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={R2_BAR_HEIGHT * 2 + 46}
                  textAnchor="middle"
                  className="fill-fg-subtle font-mono text-[12px]"
                >
                  {formatNumber(ratio, 2)}
                </text>
              </g>
            );
          })}
          <text
            x={R2_LABEL_WIDTH + (R2_VIEW_WIDTH - R2_LABEL_WIDTH) / 2}
            y={R2_BAR_HEIGHT * 2 + 62}
            textAnchor="middle"
            className="fill-fg-muted font-mono text-[12px]"
          >
            Jaccard
          </text>
        </svg>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="surface-card flex flex-col gap-2 p-4">
            <span className="eyebrow text-fg-subtle">{props.blankLabel}</span>
            <p className="font-mono text-2xl font-semibold text-danger tabular">
              {formatNumber(props.blankJaccard, 3)}
            </p>
            <p className="text-xs leading-relaxed text-fg-muted">{props.blankNote}</p>
          </div>
          <div className="surface-card flex flex-col gap-2 p-4">
            <span className="eyebrow text-fg-subtle">{props.realLabel}</span>
            <p className="font-mono text-2xl font-semibold text-brand tabular">
              {formatNumber(props.realRealJaccard, 3)}
            </p>
            <p className="text-xs leading-relaxed text-fg-muted">{props.realNote}</p>
          </div>
          <div className="surface-card flex flex-col gap-2 p-4">
            <span className="eyebrow text-fg-subtle">{props.gapLabel}</span>
            <p className="text-2xl font-semibold text-fg">
              <span className="font-mono tabular">{formatNumber(props.deltaNull, 3)}</span>
              {props.gapUnit.length === 0 ? null : (
                <span className="ml-1 text-sm text-fg-muted">{props.gapUnit}</span>
              )}
            </p>
            <p className="text-xs leading-relaxed text-fg-muted">{copy.r2DeltaNote}</p>
          </div>
        </div>

        <ScopeRow scope={props.scope} heading={props.scopeHeading} />
      </CardContent>
    </Card>
  );
}
R2Lab.displayName = 'R2Lab';

/* ───────────────────────────────────────────────────────────────────────
   R3 操作点：召回增益与假阳性必须一起读
   ─────────────────────────────────────────────────────────────────────── */

export interface R3Props {
  locale: Locale;
  code: string;
  title: string;
  controlLabel: string;
  controlHint: string;
  controlUnit: string;
  deltaRecallMaxPp: number;
  deltaRecallCiLo: number;
  deltaRecallCiHi: number;
  deltaPosRateMaxPp: number;
  precisionDropMaxPp: number;
  fpStart: number;
  fpEnd: number;
  recallLabel: string;
  recallUnit: string;
  recallNote: string;
  posRateLabel: string;
  posRateUnit: string;
  precisionLabel: string;
  precisionUnit: string;
  fpLabel: string;
  fpUnit: string;
  fpNote: string;
  scope: ReversalScope;
  resetLabel: string;
  scopeHeading: string;
}

const R3_VIEW_WIDTH = 1000;
const R3_PANEL_HEIGHT = 164;
const R3_PAD = 24;
const R3_LABEL_GUTTER = 108;
const R3_X_TICKS = 4;
/**
 * 面板底部留给「横轴刻度 + 轴标题」的两行空间（12px 字号）。
 * 此前 148 高的面板里两行基线只差 9 个单位，轴标题「对比度降低 %」和中间的「50%」
 * 叠在一起，最下面一行也被 viewBox 裁掉；现在轴标题改到刻度下方 18 个单位。
 */
const R3_AXIS_BOTTOM = R3_PANEL_HEIGHT - 44;

/**
 * 召回增益与假阳性各有自己的量纲（pp vs 绝对计数），
 * 画进同一坐标系会得到两条重合的「归一化直线」，反而掩盖了真实形状。
 * 所以拆成两个上下堆叠、各自纵轴的面板，只共用横轴与游标。
 */
function R3Panel({
  title,
  progress,
  from,
  to,
  decimals,
  unit,
  tone,
  xLabel,
  copy,
}: {
  title: string;
  progress: MotionValue<number>;
  from: number;
  to: number;
  decimals: number;
  unit: string;
  tone: 'var(--data-1)' | 'var(--data-4)';
  xLabel: string;
  copy: (typeof LAB_COPY)[Locale];
}): ReactNode {
  const plotWidth = R3_VIEW_WIDTH - R3_PAD * 2 - R3_LABEL_GUTTER;
  const plotHeight = R3_AXIS_BOTTOM - R3_PAD;

  const originX = R3_PAD + R3_LABEL_GUTTER;

  const toX = (ratio: number): number => originX + ratio * plotWidth;
  const toY = (ratio: number): number => R3_PAD + (1 - ratio) * plotHeight;

  const value = useTransform(progress, [0, 1], [from, to]);
  const cursorX = useTransform(progress, (ratio) => toX(ratio));
  const cursorY = useTransform(progress, (ratio) => toY(ratio));

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <span className="eyebrow text-fg-subtle">{title}</span>
        <span className="text-lg font-semibold text-fg">
          <LiveReadout source={value} decimals={decimals} unit={unit} />
        </span>
      </div>
      <svg
        role="img"
        aria-label={copy.r3PanelAria(
          title,
          formatNumber(from, decimals),
          formatNumber(to, decimals),
          unit,
        )}
        viewBox={`0 0 ${String(R3_VIEW_WIDTH)} ${String(R3_PANEL_HEIGHT)}`}
        className="h-auto w-full"
      >
        <title>{title}</title>
        <desc>
          {copy.r3PanelDesc(
            title,
            formatNumber(from, decimals),
            formatNumber(to, decimals),
            unit,
            xLabel,
          )}
        </desc>
        <line
          x1={originX}
          x2={R3_VIEW_WIDTH - R3_PAD}
          y1={R3_AXIS_BOTTOM}
          y2={R3_AXIS_BOTTOM}
          stroke="var(--line-strong)"
          strokeWidth={1}
        />
        <text x={R3_PAD} y={R3_PAD + 10} className="fill-fg-subtle font-mono text-[12px]">
          {formatNumber(to, decimals)}
        </text>
        <text x={R3_PAD} y={R3_AXIS_BOTTOM} className="fill-fg-subtle font-mono text-[12px]">
          {formatNumber(from, decimals)}
        </text>
        {/* 横轴刻度：基线在轴下方 14 个单位，轴标题再往下 18 个单位，两行不再叠字。 */}
        {Array.from({ length: R3_X_TICKS + 1 }, (_, index) => {
          const ratio = index / R3_X_TICKS;
          const x = toX(ratio);
          return (
            <text
              key={`r3-tick-${String(index)}`}
              x={x}
              y={R3_AXIS_BOTTOM + 14}
              textAnchor="middle"
              className="fill-fg-subtle font-mono text-[12px]"
            >
              {formatNumber(ratio * 100, 0)}%
            </text>
          );
        })}
        <text
          x={originX + plotWidth / 2}
          y={R3_AXIS_BOTTOM + 32}
          textAnchor="middle"
          className="fill-fg-muted font-mono text-[12px]"
        >
          {xLabel}
        </text>
        <path
          d={`M${String(toX(0))} ${String(toY(0))}L${String(toX(1))} ${String(toY(1))}`}
          stroke={tone}
          strokeWidth={2}
          fill="none"
        />
        <motion.line
          x1={cursorX}
          x2={cursorX}
          y1={R3_PAD}
          y2={R3_AXIS_BOTTOM}
          stroke="var(--brand)"
          strokeWidth={1.5}
        />
        <motion.circle cx={cursorX} cy={cursorY} r={6} fill={tone} />
      </svg>
    </div>
  );
}

export function R3Lab(props: R3Props): ReactNode {
  const progress = useMotionValue(1);
  const copy = LAB_COPY[props.locale];

  const deltaRecall = useTransform(progress, [0, 1], [0, props.deltaRecallMaxPp]);
  const deltaPosRate = useTransform(progress, [0, 1], [0, props.deltaPosRateMaxPp]);
  const deltaPrecision = useTransform(progress, [0, 1], [0, props.precisionDropMaxPp]);
  const falsePositives = useTransform(progress, [0, 1], [props.fpStart, props.fpEnd]);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="warn">{props.code}</Badge>
          <CardTitle>{props.title}</CardTitle>
        </div>
        <CardDescription>{props.scope.note}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <LabSlider
          label={props.controlLabel}
          hint={props.controlHint}
          min={0}
          max={100}
          step={1}
          unit={props.controlUnit}
          decimals={0}
          progress={progress}
          initialValue={100}
          resetLabel={props.resetLabel}
        />

        <div className="flex flex-col gap-6">
          <R3Panel
            title={props.recallLabel}
            progress={progress}
            from={0}
            to={props.deltaRecallMaxPp}
            decimals={2}
            unit={props.recallUnit}
            tone="var(--data-1)"
            xLabel={`${props.controlLabel} ${props.controlUnit}`}
            copy={copy}
          />
          <R3Panel
            title={props.fpLabel}
            progress={progress}
            from={props.fpStart}
            to={props.fpEnd}
            decimals={0}
            unit={props.fpUnit}
            tone="var(--data-4)"
            xLabel={`${props.controlLabel} ${props.controlUnit}`}
            copy={copy}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ReadoutTile
            label={props.recallLabel}
            source={deltaRecall}
            decimals={2}
            unit={props.recallUnit}
            note={copy.r3CiNote(
              formatNumber(props.deltaRecallCiLo, 2),
              formatNumber(props.deltaRecallCiHi, 2),
              props.recallUnit,
            )}
            tone="brand"
          />
          <ReadoutTile
            label={props.posRateLabel}
            source={deltaPosRate}
            decimals={2}
            unit={props.posRateUnit}
            note={copy.r3PosNote}
            tone="accent"
          />
          <ReadoutTile
            label={props.precisionLabel}
            source={deltaPrecision}
            decimals={2}
            unit={props.precisionUnit}
            note={copy.r3PrecisionNote}
            tone="warn"
          />
          <ReadoutTile
            label={props.fpLabel}
            source={falsePositives}
            decimals={0}
            unit={props.fpUnit}
            note={props.fpNote}
            tone="danger"
          />
        </div>

        <ScopeRow scope={props.scope} heading={props.scopeHeading} />
      </CardContent>
    </Card>
  );
}
R3Lab.displayName = 'R3Lab';

/* ───────────────────────────────────────────────────────────────────────
   R4 契约/输出模式：指标跳变来自输出模式，不是数值精度
   ─────────────────────────────────────────────────────────────────────── */

export interface R4Props {
  locale: Locale;
  code: string;
  title: string;
  controlLabel: string;
  controlHint: string;
  option4bitLabel: string;
  optionBf16Label: string;
  vrsLabel: string;
  vrsNote: string;
  vrs4bit: number;
  vrsBf16: number;
  vrsRatio: number;
  reasoningLabel: string;
  reasoningUnit: string;
  reasoningNote: string;
  reasoning4bitPct: number;
  reasoningBf16Pct: number;
  scope: ReversalScope;
  resetLabel: string;
  scopeHeading: string;
}

export function R4Lab(props: R4Props): ReactNode {
  const [mode, setMode] = useState<'4bit' | 'bf16'>('4bit');
  const bf16 = mode === 'bf16';
  const copy = LAB_COPY[props.locale];
  const reduced = useReducedMotion() === true;

  // 弹簧承载的是「切换进度」，读数由它映射到真实指标值，避免把进度本身当数值显示。
  const vrsProgress = useSpring(bf16 ? 1 : 0, SPRING);
  const reasoningProgress = useSpring(bf16 ? 1 : 0, SPRING);
  const vrs = useTransform(vrsProgress, [0, 1], [props.vrs4bit, props.vrsBf16]);
  const reasoning = useTransform(reasoningProgress, [0, 1], [props.reasoning4bitPct, props.reasoningBf16Pct]);

  const vrsValue = bf16 ? props.vrsBf16 : props.vrs4bit;
  const reasoningValue = bf16 ? props.reasoningBf16Pct : props.reasoning4bitPct;

  // 降级：读数不做弹簧过渡，直接落到目标值（否则数字仍会逐帧滚动，ProgressRing 同步受弹簧驱动）。
  const instantVrs = useMotionValue(vrsValue);
  const instantReasoning = useMotionValue(reasoningValue);

  useEffect(() => {
    vrsProgress.set(bf16 ? 1 : 0);
    reasoningProgress.set(bf16 ? 1 : 0);
    instantVrs.set(vrsValue);
    instantReasoning.set(reasoningValue);
  }, [bf16, vrsProgress, reasoningProgress, instantVrs, instantReasoning, vrsValue, reasoningValue]);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="danger">{props.code}</Badge>
          <CardTitle>{props.title}</CardTitle>
        </div>
        <CardDescription>{props.scope.note}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-sm font-medium text-fg">{props.controlLabel}</span>
          <div className="flex items-center gap-3">
            <span className={cn('text-sm', bf16 ? 'text-fg-muted' : 'text-fg')}>{props.option4bitLabel}</span>
            <Switch
              checked={bf16}
              onCheckedChange={(checked) => {
                setMode(checked ? 'bf16' : '4bit');
              }}
              aria-label={props.controlLabel}
            />
            <span className={cn('text-sm', bf16 ? 'text-fg' : 'text-fg-muted')}>{props.optionBf16Label}</span>
          </div>
          <span role="status" aria-live="polite" className="text-xs text-fg-subtle">
            {copy.r4Status(bf16 ? props.optionBf16Label : props.option4bitLabel)}
          </span>
          <button
            type="button"
            onClick={() => {
              setMode('4bit');
            }}
            className="label-num inline-flex min-h-6 items-center rounded-xs px-1 text-fg-subtle transition-colors duration-fast hover:text-fg [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-2"
          >
            {props.resetLabel}
          </button>
        </div>
        <p className="text-xs leading-relaxed text-fg-muted">{props.controlHint}</p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="surface-card flex items-center gap-5 p-5">
            <ProgressRing
              value={vrsValue * 100}
              label={`${props.vrsLabel} ${formatNumber(vrsValue, 3)}`}
              tone={bf16 ? 'danger' : 'brand'}
            />
            <div className="flex flex-col gap-1.5">
              <span className="eyebrow text-fg-subtle">{props.vrsLabel}</span>
              <p className="text-2xl font-semibold text-fg">
                <LiveReadout source={reduced ? instantVrs : vrs} decimals={3} unit="" />
              </p>
              <p className="text-xs leading-relaxed text-fg-muted">{props.vrsNote}</p>
            </div>
          </div>

          <div className="surface-card flex items-center gap-5 p-5">
            <ProgressRing
              value={reasoningValue}
              label={`${props.reasoningLabel} ${formatNumber(reasoningValue, 2)} ${props.reasoningUnit}`}
              tone={bf16 ? 'warn' : 'brand'}
            />
            <div className="flex flex-col gap-1.5">
              <span className="eyebrow text-fg-subtle">{props.reasoningLabel}</span>
              <p className="text-2xl font-semibold text-fg">
                <LiveReadout source={reduced ? instantReasoning : reasoning} decimals={2} unit={props.reasoningUnit} />
              </p>
              <p className="text-xs leading-relaxed text-fg-muted">{props.reasoningNote}</p>
            </div>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-fg-muted">
          {copy.r4Footer(formatNumber(props.vrsRatio, 2))}
        </p>

        <ScopeRow scope={props.scope} heading={props.scopeHeading} />
      </CardContent>
    </Card>
  );
}
R4Lab.displayName = 'R4Lab';

/* ───────────────────────────────────────────────────────────────────────
   实验台总成
   ─────────────────────────────────────────────────────────────────────── */

export interface ReversalLabProps {
  r1: R1Props;
  r2: R2Props;
  r3: R3Props;
  r4: R4Props;
  intro: string;
  /** 强度对照表的列名。 */
  matrixLabels: { reversal: string; strength: string; coverage: string; caption: string };
}

export function ReversalLab({ r1, r2, r3, r4, intro, matrixLabels }: ReversalLabProps): ReactNode {
  const reduced = useReducedMotion() === true;
  const rows = [r1, r2, r3, r4];

  return (
    <div className="relative flex flex-col gap-10">
      <GridBackdrop className="pointer-events-none absolute inset-0 -z-10 opacity-40" aria-hidden="true" />
      <p className="max-w-3xl text-base leading-relaxed text-fg-muted">{intro}</p>

      {/* 四项强度对照：两项全六模型、两项部分检查点，先读表再拖滑块。 */}
      <div className="surface-card overflow-hidden">
        <table className="w-full border-collapse text-sm">
          <caption className="px-4 pt-4 pb-2 text-left text-xs leading-relaxed text-fg-subtle">
            {matrixLabels.caption}
          </caption>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="px-4 py-2 text-left font-medium text-fg-muted">
                {matrixLabels.reversal}
              </th>
              <th scope="col" className="px-4 py-2 text-left font-medium text-fg-muted">
                {matrixLabels.strength}
              </th>
              <th scope="col" className="hidden px-4 py-2 text-left font-medium text-fg-muted sm:table-cell">
                {matrixLabels.coverage}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.code} className="border-b border-line last:border-b-0">
                <th scope="row" className="px-4 py-2.5 text-left align-top">
                  <span className="label-num mr-2 text-fg-subtle">{row.code}</span>
                  <span className="font-medium text-fg">{row.title}</span>
                </th>
                <td className="px-4 py-2.5 align-top">
                  <Badge variant={row.scope.level === 'full' ? 'ok' : 'warn'}>{row.scope.label}</Badge>
                </td>
                <td className="hidden px-4 py-2.5 align-top text-xs leading-relaxed text-fg-muted sm:table-cell">
                  {row.scope.note}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <motion.div
        id="r1"
        className="scroll-mt-24"
        initial={reduced ? false : { opacity: 0, y: 18 }}
        whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-12% 0px' }}
        transition={{ duration: 0.55, ease: EASE }}
      >
        <R1Lab {...r1} />
      </motion.div>

      <motion.div
        id="r2"
        className="scroll-mt-24"
        initial={reduced ? false : { opacity: 0, y: 18 }}
        whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-12% 0px' }}
        transition={{ duration: 0.55, ease: EASE }}
      >
        <R2Lab {...r2} />
      </motion.div>

      <motion.div
        id="r3"
        className="scroll-mt-24"
        initial={reduced ? false : { opacity: 0, y: 18 }}
        whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-12% 0px' }}
        transition={{ duration: 0.55, ease: EASE }}
      >
        <R3Lab {...r3} />
      </motion.div>

      <motion.div
        id="r4"
        className="scroll-mt-24"
        initial={reduced ? false : { opacity: 0, y: 18 }}
        whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-12% 0px' }}
        transition={{ duration: 0.55, ease: EASE }}
      >
        <R4Lab {...r4} />
      </motion.div>
    </div>
  );
}
ReversalLab.displayName = 'ReversalLab';
