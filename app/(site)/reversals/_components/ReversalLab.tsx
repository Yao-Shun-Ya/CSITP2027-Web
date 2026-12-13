'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useMotionValue, useMotionValueEvent, useSpring, useTransform } from 'motion/react';
import { GridBackdrop } from '@/components/art/GridBackdrop';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ProgressRing } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/components/ui/cn';

/* ───────────────────────────────────────────────────────────────────────
   四个实验台共用的小工具
   ─────────────────────────────────────────────────────────────────────── */

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const SPRING = { stiffness: 260, damping: 24 } as const;

/** 滑块读数格式化：整数不带小数，小数按给定位数。 */
function formatReadout(value: number, decimals: number): string {
  return value.toFixed(decimals);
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
  source: ReturnType<typeof useMotionValue<number>>;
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

/** 原生 range 控件：样式全走 token，不引第三方滑块库。 */
function RangeControl({
  label,
  hint,
  min,
  max,
  step,
  progress,
}: {
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  progress: ReturnType<typeof useMotionValue<number>>;
}): ReactNode {
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium text-fg">{label}</span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          defaultValue={max}
          onChange={(event) => {
            const raw = Number.parseFloat(event.currentTarget.value);
            const ratio = max === min ? 0 : (raw - min) / (max - min);
            progress.set(ratio);
          }}
          className={cn(
            'h-2 w-full cursor-ew-resize appearance-none rounded-full bg-surface-3',
            'accent-brand',
            'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
          )}
          aria-describedby={`${label}-hint`}
        />
      </label>
      <p id={`${label}-hint`} className="text-xs leading-relaxed text-fg-muted">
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
  source: ReturnType<typeof useMotionValue<number>>;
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

/* ───────────────────────────────────────────────────────────────────────
   R1 响应性：分母越大，答案空间越不随之扩张
   ─────────────────────────────────────────────────────────────────────── */

export interface R1Props {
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
  scopeNote: string;
}

/**
 * 方格网格用 Canvas 画：上千个格子走 DOM 会拖垮首屏，
 * 而这里的重点恰恰是「格子很多、颜色很少」这个视觉事实。
 */
function AnswerGrid({
  progress,
  totalImages,
  distinctMax,
}: {
  progress: ReturnType<typeof useMotionValue<number>>;
  totalImages: number;
  distinctMax: number;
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
    const palette = Array.from({ length: distinctMax }, (_, index) => {
      const token = index % 2 === 0 ? '--data-1' : index % 3 === 0 ? '--data-2' : '--data-3';
      return getComputedStyle(document.documentElement).getPropertyValue(token).trim();
    });
    const idle = getComputedStyle(document.documentElement).getPropertyValue('--surface-3').trim();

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

    const unsubscribe = progress.on('change', draw);

    return () => {
      observer.disconnect();
      unsubscribe();
    };
  }, [progress, totalImages, distinctMax]);

  return (
    <div
      ref={wrapRef}
      className="relative h-56 w-full overflow-hidden rounded-md border border-line bg-surface-2 sm:h-72"
    >
      <canvas ref={canvasRef} aria-hidden="true" className="size-full" />
      <p className="pointer-events-none absolute bottom-2 left-3 font-mono text-[11px] text-fg-subtle">
        每个方格是一张输入图像，颜色代表模型给出的答案
      </p>
    </div>
  );
}

export function R1Lab(props: R1Props): ReactNode {
  const progress = useMotionValue(1);

  const distinct = useTransform(progress, [0, 1], [props.distinctMin, props.distinctMax]);
  const identical = useTransform(progress, [0, 1], [props.identicalMaxPct, props.identicalMinPct]);

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="brand">P1</Badge>
          <CardTitle>响应性：图像依赖度不可识别，而非为零</CardTitle>
        </div>
        <CardDescription>{props.scopeNote}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <RangeControl
          label={props.controlLabel}
          hint={props.controlHint}
          min={0}
          max={props.totalImages}
          step={1}
          progress={progress}
        />

        <AnswerGrid progress={progress} totalImages={props.totalImages} distinctMax={props.distinctMax} />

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
          {props.modelsBlind}/{props.modelsTotal} 个模型落入这个区间：分母涨到上千，答案空间仍停在这个量级。
        </p>
      </CardContent>
    </Card>
  );
}
R1Lab.displayName = 'R1Lab';

/* ───────────────────────────────────────────────────────────────────────
   R2 零模型：两个 Jaccard 必须放在同一把尺子上
   ─────────────────────────────────────────────────────────────────────── */

export interface R2Props {
  controlLabel: string;
  controlHint: string;
  blankJaccard: number;
  realRealJaccard: number;
  blankLabel: string;
  blankNote: string;
  realLabel: string;
  realNote: string;
  gapLabel: string;
  gapUnit: string;
  scopeNote: string;
}

const R2_VIEW_WIDTH = 1000;
const R2_BAR_HEIGHT = 28;
const R2_LABEL_WIDTH = 150;

export function R2Lab(props: R2Props): ReactNode {
  const progress = useMotionValue(0.5);
  const threshold = useTransform(progress, [0, 1], [0, 1]);
  const gap = useTransform(threshold, [0, 1], [props.realRealJaccard - props.blankJaccard, 0]);

  const blankX = (props.blankJaccard / 1) * (R2_VIEW_WIDTH - R2_LABEL_WIDTH);
  const realX = (props.realRealJaccard / 1) * (R2_VIEW_WIDTH - R2_LABEL_WIDTH);
  const cursorX = useTransform(threshold, (value) => R2_LABEL_WIDTH + value * (R2_VIEW_WIDTH - R2_LABEL_WIDTH));

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="accent">P2</Badge>
          <CardTitle>零模型：空白对照的低值来自拒答模板</CardTitle>
        </div>
        <CardDescription>{props.scopeNote}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <RangeControl
          label={props.controlLabel}
          hint={props.controlHint}
          min={0}
          max={1}
          step={0.001}
          progress={progress}
        />

        <svg
          role="img"
          aria-label={`${props.blankLabel} 与 ${props.realLabel} 在同一 Jaccard 刻度上的对比`}
          viewBox={`0 0 ${String(R2_VIEW_WIDTH)} ${String(R2_BAR_HEIGHT * 2 + 40)}`}
          className="h-auto w-full"
        >
          <title>{`${props.blankLabel} 与 ${props.realLabel} 的 Jaccard 对比`}</title>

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
          <line
            x1={R2_LABEL_WIDTH}
            x2={R2_VIEW_WIDTH}
            y1={R2_BAR_HEIGHT * 2 + 20}
            y2={R2_BAR_HEIGHT * 2 + 20}
            stroke="var(--line-strong)"
            strokeWidth={1}
          />
        </svg>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="surface-card flex flex-col gap-2 p-4">
            <span className="eyebrow text-fg-subtle">
              {props.blankLabel}
            </span>
            <p className="font-mono text-2xl font-semibold text-danger tabular">{props.blankJaccard}</p>
            <p className="text-xs leading-relaxed text-fg-muted">{props.blankNote}</p>
          </div>
          <div className="surface-card flex flex-col gap-2 p-4">
            <span className="eyebrow text-fg-subtle">
              {props.realLabel}
            </span>
            <p className="font-mono text-2xl font-semibold text-brand tabular">{props.realRealJaccard}</p>
            <p className="text-xs leading-relaxed text-fg-muted">{props.realNote}</p>
          </div>
          <div className="surface-card flex flex-col gap-2 p-4">
            <span className="eyebrow text-fg-subtle">
              {props.gapLabel}
            </span>
            <p className="text-2xl font-semibold text-fg">
              <LiveReadout source={gap} decimals={3} unit={props.gapUnit} />
            </p>
            <p className="text-xs leading-relaxed text-fg-muted">
              阈值继续往右拖，两个读数就落到同一侧，差值不再可解释。
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
R2Lab.displayName = 'R2Lab';

/* ───────────────────────────────────────────────────────────────────────
   R3 操作点：召回增益与假阳性必须一起读
   ─────────────────────────────────────────────────────────────────────── */

export interface R3Props {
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
  scopeNote: string;
}

const R3_VIEW_WIDTH = 1000;
const R3_PANEL_HEIGHT = 132;
const R3_PAD = 24;
const R3_LABEL_GUTTER = 108;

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
}: {
  title: string;
  progress: ReturnType<typeof useMotionValue<number>>;
  from: number;
  to: number;
  decimals: number;
  unit: string;
  tone: 'var(--data-1)' | 'var(--data-4)';
}): ReactNode {
  const plotWidth = R3_VIEW_WIDTH - R3_PAD * 2 - R3_LABEL_GUTTER;
  const plotHeight = R3_PANEL_HEIGHT - R3_PAD * 2;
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
        aria-label={`${title}随对比度降低程度变化的曲线`}
        viewBox={`0 0 ${String(R3_VIEW_WIDTH)} ${String(R3_PANEL_HEIGHT)}`}
        className="h-auto w-full"
      >
        <title>{`${title}随对比度降低程度变化`}</title>
        <line
          x1={originX}
          x2={R3_VIEW_WIDTH - R3_PAD}
          y1={R3_PANEL_HEIGHT - R3_PAD}
          y2={R3_PANEL_HEIGHT - R3_PAD}
          stroke="var(--line-strong)"
          strokeWidth={1}
        />
        <text x={R3_PAD} y={R3_PAD + 10} className="fill-fg-subtle font-mono text-[11px]">
          {to.toFixed(decimals)}
        </text>
        <text x={R3_PAD} y={R3_PANEL_HEIGHT - R3_PAD} className="fill-fg-subtle font-mono text-[11px]">
          {from.toFixed(decimals)}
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
          y2={R3_PANEL_HEIGHT - R3_PAD}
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

  const deltaRecall = useTransform(progress, [0, 1], [0, props.deltaRecallMaxPp]);
  const deltaPosRate = useTransform(progress, [0, 1], [0, props.deltaPosRateMaxPp]);
  const deltaPrecision = useTransform(progress, [0, 1], [0, props.precisionDropMaxPp]);
  const falsePositives = useTransform(progress, [0, 1], [props.fpStart, props.fpEnd]);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="warn">P3</Badge>
          <CardTitle>操作点：只看召回就会把结论读反</CardTitle>
        </div>
        <CardDescription>{props.scopeNote}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <RangeControl
          label={props.controlLabel}
          hint={props.controlHint}
          min={0}
          max={100}
          step={1}
          progress={progress}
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
          />
          <R3Panel
            title={props.fpLabel}
            progress={progress}
            from={props.fpStart}
            to={props.fpEnd}
            decimals={0}
            unit={props.fpUnit}
            tone="var(--data-4)"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <ReadoutTile
            label={props.recallLabel}
            source={deltaRecall}
            decimals={2}
            unit={props.recallUnit}
            note={`区间 [${String(props.deltaRecallCiLo)}, ${String(props.deltaRecallCiHi)}]`}
            tone="brand"
          />
          <ReadoutTile
            label={props.posRateLabel}
            source={deltaPosRate}
            decimals={2}
            unit={props.posRateUnit}
            note="阳性判读率同步上移。"
            tone="accent"
          />
          <ReadoutTile
            label={props.precisionLabel}
            source={deltaPrecision}
            decimals={2}
            unit={props.precisionUnit}
            note="精确率反向下降。"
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
      </CardContent>
    </Card>
  );
}
R3Lab.displayName = 'R3Lab';

/* ───────────────────────────────────────────────────────────────────────
   R4 契约/输出模式：指标跳变来自输出模式，不是数值精度
   ─────────────────────────────────────────────────────────────────────── */

export interface R4Props {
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
  scopeNote: string;
}

export function R4Lab(props: R4Props): ReactNode {
  const [mode, setMode] = useState<'4bit' | 'bf16'>('4bit');
  const bf16 = mode === 'bf16';

  // 弹簧承载的是「切换进度」，读数由它映射到真实指标值，避免把进度本身当数值显示。
  const vrsProgress = useSpring(bf16 ? 1 : 0, SPRING);
  const reasoningProgress = useSpring(bf16 ? 1 : 0, SPRING);
  const vrs = useTransform(vrsProgress, [0, 1], [props.vrs4bit, props.vrsBf16]);
  const reasoning = useTransform(reasoningProgress, [0, 1], [props.reasoning4bitPct, props.reasoningBf16Pct]);

  useEffect(() => {
    vrsProgress.set(bf16 ? 1 : 0);
    reasoningProgress.set(bf16 ? 1 : 0);
  }, [bf16, vrsProgress, reasoningProgress]);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="danger">P4</Badge>
          <CardTitle>契约与输出模式：量化位宽改变的是输出体制</CardTitle>
        </div>
        <CardDescription>{props.scopeNote}</CardDescription>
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
        </div>
        <p className="text-xs leading-relaxed text-fg-muted">{props.controlHint}</p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="surface-card flex items-center gap-5 p-5">
            <ProgressRing
              value={bf16 ? props.vrsBf16 * 100 : props.vrs4bit * 100}
              label={props.vrsLabel}
              tone={bf16 ? 'danger' : 'brand'}
            />
            <div className="flex flex-col gap-1.5">
              <span className="eyebrow text-fg-subtle">
                {props.vrsLabel}
              </span>
              <p className="text-2xl font-semibold text-fg">
                <LiveReadout source={vrs} decimals={3} unit="" />
              </p>
              <p className="text-xs leading-relaxed text-fg-muted">{props.vrsNote}</p>
            </div>
          </div>

          <div className="surface-card flex items-center gap-5 p-5">
            <ProgressRing
              value={bf16 ? props.reasoningBf16Pct : props.reasoning4bitPct}
              label={props.reasoningLabel}
              tone={bf16 ? 'warn' : 'brand'}
            />
            <div className="flex flex-col gap-1.5">
              <span className="eyebrow text-fg-subtle">
                {props.reasoningLabel}
              </span>
              <p className="text-2xl font-semibold text-fg">
                <LiveReadout source={reasoning} decimals={2} unit={props.reasoningUnit} />
              </p>
              <p className="text-xs leading-relaxed text-fg-muted">{props.reasoningNote}</p>
            </div>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-fg-muted">
          两个读数同时跳变，变化倍数 {props.vrsRatio}×：指标变化来自输出模式切换，而不是数值精度本身。
        </p>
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
  scopeHeading: string;
}

export function ReversalLab({ r1, r2, r3, r4, intro, scopeHeading }: ReversalLabProps): ReactNode {
  return (
    <div className="relative flex flex-col gap-10">
      <GridBackdrop className="pointer-events-none absolute inset-0 -z-10 opacity-40" aria-hidden="true" />
      <p className="max-w-3xl text-base leading-relaxed text-fg-muted">{intro}</p>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-12% 0px' }}
        transition={{ duration: 0.55, ease: EASE }}
      >
        <R1Lab {...r1} />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-12% 0px' }}
        transition={{ duration: 0.55, ease: EASE }}
      >
        <R2Lab {...r2} />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-12% 0px' }}
        transition={{ duration: 0.55, ease: EASE }}
      >
        <R3Lab {...r3} />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-12% 0px' }}
        transition={{ duration: 0.55, ease: EASE }}
      >
        <R4Lab {...r4} />
      </motion.div>

      <section aria-labelledby="reversal-scope-heading" className="surface-card flex flex-col gap-3 p-6">
        <h2 id="reversal-scope-heading" className="font-serif text-xl font-semibold text-fg">
          {scopeHeading}
        </h2>
        <ul className="flex flex-col gap-2 text-sm leading-relaxed text-fg-muted">
          {[r1.scopeNote, r2.scopeNote, r3.scopeNote, r4.scopeNote].map((note, index) => (
            <li key={String(index)} className="flex gap-3">
              <span aria-hidden="true" className="font-mono text-xs text-fg-subtle">
                P{String(index + 1)}
              </span>
              <span>{note}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
ReversalLab.displayName = 'ReversalLab';
