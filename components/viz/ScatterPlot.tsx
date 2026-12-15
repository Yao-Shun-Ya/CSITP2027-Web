'use client';

import { useState, type ReactNode } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/components/ui/cn';
import { formatNumber, TONE_VAR, type VizTone } from './shared';

export type MarkerShape = 'circle' | 'square' | 'triangle' | 'diamond';

export interface ScatterPoint {
  x: number;
  y: number;
  label?: string;
  /** 静态标注里跟在 `label` 后的量值（如「0.46%」）；只用于 `showPointLabels` 与读屏描述，不改变 hover 读数。 */
  valueLabel?: string;
}

export interface ScatterSeries {
  label: string;
  points: ScatterPoint[];
  tone?: VizTone;
  /** 形状是第二编码：颜色之外还能靠形状分辨序列，色觉障碍与灰度打印都不丢信息。 */
  marker?: MarkerShape;
}

export interface ScatterReferenceLine {
  axis: 'x' | 'y';
  value: number;
  label: string;
}

/** x 轴刻度类型；`log` 要求 xDomain 两端都为正（如 0.1–100 的触发率），否则自动退回线性。 */
export type ScatterXScale = 'linear' | 'log';

/**
 * 左下象限阴影（数据坐标）：x ≤ xMax 且 y ≤ yMax。
 * y 轴向上为正，所以「左下」= 更小的 x、更小的 y（如静默失败象限 x ≤ 1、y ≤ −10）。
 * 只在调用方显式传入时绘制。
 */
export interface ScatterQuadrant {
  xMax: number;
  yMax: number;
  label?: string;
}

export interface ScatterPlotProps {
  series: ScatterSeries[];
  xLabel: string;
  yLabel: string;
  xDomain?: [number, number];
  yDomain?: [number, number];
  /** x 轴刻度类型；默认 `linear`，与旧行为一致。 */
  xScale?: ScatterXScale;
  /** x 轴的口径说明（如「对数刻度」），画在轴标题右侧；不传则不画。 */
  xNote?: string;
  /** 左下象限阴影；不传则不画。 */
  quadrant?: ScatterQuadrant;
  /** 在点旁直接标注 `point.label`（触屏没有 hover 也能看出每个点是谁）；默认关闭。 */
  showPointLabels?: boolean;
  referenceLines?: ScatterReferenceLine[];
  className?: string;
  ariaLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  /**
   * 读屏描述句（<desc> / aria-label）的标点与连接词语言。
   * 图上的轴标签、点名、数值都已由调用方按 locale 传进来；这里只影响
   * 「A，B；C：D」这类连接符，避免英文页读出中文标点与连接词。
   */
  locale?: 'zh' | 'en';
}

const VIEW_WIDTH = 640;
const VIEW_HEIGHT = 380;
const PAD_LEFT = 60;
const PAD_RIGHT = 24;
const PAD_TOP = 24;
const PAD_BOTTOM = 52;
const PLOT_WIDTH = VIEW_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = VIEW_HEIGHT - PAD_TOP - PAD_BOTTOM;
const TICK_COUNT = 4;
const POINT_RADIUS = 4;
const LEGEND_SIZE = 10;

const FALLBACK_MARKERS: readonly MarkerShape[] = ['circle', 'square', 'triangle', 'diamond'];

function markerOf(series: ScatterSeries, index: number): MarkerShape {
  return series.marker ?? FALLBACK_MARKERS[index % FALLBACK_MARKERS.length] ?? 'circle';
}

/** 一个形状一次路径：图例与散点共用，保证「图例里的样子 = 图上的样子」。 */
function MarkerGlyph({
  shape,
  x,
  y,
  size,
  fill,
  stroke,
}: {
  shape: MarkerShape;
  x: number;
  y: number;
  size: number;
  fill: string;
  stroke: string;
}): ReactNode {
  if (shape === 'square') {
    return <rect x={x - size} y={y - size} width={size * 2} height={size * 2} fill={fill} stroke={stroke} />;
  }
  if (shape === 'triangle') {
    return (
      <path
        d={`M${x} ${y - size}L${x + size} ${y + size}L${x - size} ${y + size}Z`}
        fill={fill}
        stroke={stroke}
      />
    );
  }
  if (shape === 'diamond') {
    return (
      <path
        d={`M${x} ${y - size}L${x + size} ${y}L${x} ${y + size}L${x - size} ${y}Z`}
        fill={fill}
        stroke={stroke}
      />
    );
  }

  return <circle cx={x} cy={y} r={size} fill={fill} stroke={stroke} />;
}

interface Hovered {
  seriesIndex: number;
  pointIndex: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 对数轴的整十刻度：0.1 / 1 / 10 / 100（与论文图 03 的 10⁻¹…10² 口径一致）。 */
function logTicks(min: number, max: number): number[] {
  const start = Math.ceil(Math.log10(min) - 1e-9);
  const end = Math.floor(Math.log10(max) + 1e-9);
  const ticks: number[] = [];
  for (let exponent = start; exponent <= end; exponent += 1) {
    ticks.push(10 ** exponent);
  }

  return ticks.length >= 2 ? ticks : [min, max];
}

function formatLogTick(value: number): string {
  return value >= 1 ? formatNumber(value, 0) : formatNumber(value, value < 0.1 ? 2 : 1);
}

/**
 * 结论式描述：每个序列的点数与自己 x / y 的范围，不做趋势解读。
 * `includePoints` 打开时把每个点的标签与坐标也读出来（静态点标注的读屏等价物）。
 */
interface DescPunctuation {
  colon: string;
  comma: string;
  semicolon: string;
  open: string;
  close: string;
}

const DESC_PUNCTUATION: Record<'zh' | 'en', DescPunctuation> = {
  zh: { colon: '：', comma: '，', semicolon: '；', open: '（', close: '）' },
  en: { colon: ': ', comma: ', ', semicolon: '; ', open: ' (', close: ')' },
};

function describeSeries(
  drawable: readonly ScatterSeries[],
  xLabel: string,
  yLabel: string,
  includePoints: boolean,
  punctuation: DescPunctuation,
): string {
  const { colon, comma, semicolon, open, close } = punctuation;

  return drawable
    .map((item) => {
      const xs = item.points.map((point) => point.x);
      const ys = item.points.map((point) => point.y);
      const points = includePoints
        ? `${colon}${item.points
            .map((point) => {
              const name = `${point.label ?? ''}${point.valueLabel === undefined ? '' : ` ${point.valueLabel}`}`;
              return `${name}${open}${formatNumber(point.x, 2)}, ${formatNumber(point.y, 2)}${close}`;
            })
            .join(semicolon)}`
        : '';

      return `${item.label} · n=${String(item.points.length)} · ${xLabel} ${formatNumber(Math.min(...xs), 2)}–${formatNumber(Math.max(...xs), 2)}${comma}${yLabel} ${formatNumber(Math.min(...ys), 2)}–${formatNumber(Math.max(...ys), 2)}${points}`;
    })
    .join(semicolon);
}

export function ScatterPlot({
  series,
  xLabel,
  yLabel,
  xDomain,
  yDomain,
  xScale = 'linear',
  xNote,
  quadrant,
  showPointLabels = false,
  referenceLines = [],
  className,
  ariaLabel = 'Scatter plot',
  emptyTitle,
  emptyDescription,
  locale = 'zh',
}: ScatterPlotProps): ReactNode {
  const punctuation = DESC_PUNCTUATION[locale];
  const [hovered, setHovered] = useState<Hovered | null>(null);
  const drawable = series.filter((item) => item.points.length > 0);

  if (drawable.length === 0) {
    return <EmptyState
        title={emptyTitle ?? 'No observations yet'}
        description={emptyDescription ?? 'Nothing to plot here.'}
        className={className}
      />;
  }

  const xs = drawable.flatMap((item) => item.points.map((point) => point.x));
  const ys = drawable.flatMap((item) => item.points.map((point) => point.y));
  const [xMin, xMax] = xDomain ?? [Math.min(...xs), Math.max(...xs)];
  const [yMin, yMax] = yDomain ?? [Math.min(...ys), Math.max(...ys)];
  const xSpan = xMax - xMin === 0 ? 1 : xMax - xMin;
  const ySpan = yMax - yMin === 0 ? 1 : yMax - yMin;
  // 对数轴只在显式给了正数域时生效；不满足就退回线性，避免 log(≤0) 把图算成 NaN。
  const logX = xScale === 'log' && xMin > 0 && xMax > 0;
  const logXMin = logX ? Math.log10(xMin) : 0;
  const logXSpan = logX ? (Math.log10(xMax) - logXMin === 0 ? 1 : Math.log10(xMax) - logXMin) : 1;

  const toX = (value: number): number =>
    PAD_LEFT +
    (logX
      ? (Math.log10(Math.max(value, Number.MIN_VALUE)) - logXMin) / logXSpan
      : (value - xMin) / xSpan) *
      PLOT_WIDTH;
  const toY = (value: number): number => PAD_TOP + (1 - (value - yMin) / ySpan) * PLOT_HEIGHT;
  const xTicks = logX
    ? logTicks(xMin, xMax)
    : Array.from({ length: TICK_COUNT + 1 }, (_, index) => xMin + (xSpan / TICK_COUNT) * index);
  const yTicks = Array.from({ length: TICK_COUNT + 1 }, (_, index) => yMin + (ySpan / TICK_COUNT) * index);
  // 整数刻度（如 0 / −5 / … / −20）不显示多余的 .00；非整数域保持两位小数。
  const yTickDecimals = yTicks.every((tick) => Number.isInteger(tick)) ? 0 : 2;
  const plotBottom = PAD_TOP + PLOT_HEIGHT;
  const quadRight = quadrant === undefined ? PAD_LEFT : clamp(toX(quadrant.xMax), PAD_LEFT, PAD_LEFT + PLOT_WIDTH);
  const quadTop = quadrant === undefined ? plotBottom : clamp(toY(quadrant.yMax), PAD_TOP, plotBottom);

  const activeSeries = hovered === null ? undefined : drawable[hovered.seriesIndex];
  const activePoint = activeSeries?.points[hovered?.pointIndex ?? 0];
  const quadrantSuffix =
    quadrant?.label === undefined
      ? ''
      : locale === 'en'
        ? `; shaded quadrant: ${quadrant.label} (x ≤ ${formatNumber(quadrant.xMax, 2)} and y ≤ ${formatNumber(quadrant.yMax, 2)})`
        : `；阴影区：${quadrant.label}（x ≤ ${formatNumber(quadrant.xMax, 2)} 且 y ≤ ${formatNumber(quadrant.yMax, 2)}）`;
  const description = `${describeSeries(drawable, xLabel, yLabel, showPointLabels, punctuation)}${quadrantSuffix}`;

  return (
    <figure className={cn('relative flex flex-col gap-3', className)}>
      <div className="relative">
        <svg
          role="img"
          aria-label={`${ariaLabel}${locale === 'en' ? ': ' : '：'}${description}`}
          viewBox={`0 0 ${String(VIEW_WIDTH)} ${String(VIEW_HEIGHT)}`}
          className="h-auto w-full"
        >
          <title>{ariaLabel}</title>
          <desc>{description}</desc>

          {/* 左下象限阴影压在网格线下面：网格仍可读，点与标签在最上层。 */}
          {quadrant === undefined || quadRight <= PAD_LEFT || quadTop >= plotBottom ? null : (
            <g>
              <rect
                x={PAD_LEFT}
                y={quadTop}
                width={quadRight - PAD_LEFT}
                height={plotBottom - quadTop}
                fill="var(--accent-soft)"
                stroke="var(--accent)"
                strokeOpacity={0.45}
                strokeWidth={1}
                strokeDasharray="4 4"
              />
              {quadrant.label === undefined ? null : (
                <text
                  x={PAD_LEFT + 8}
                  y={Math.min(quadTop + 18, plotBottom - 8)}
                  className="fill-accent font-mono text-[12px]"
                >
                  {quadrant.label}
                </text>
              )}
            </g>
          )}

          {xTicks.map((tick) => (
            <g key={`x-${String(tick)}`}>
              <path
                d={`M${toX(tick).toFixed(2)} ${String(PAD_TOP)}v${String(PLOT_HEIGHT)}`}
                stroke="var(--line)"
                strokeWidth={1}
                fill="none"
              />
              <text
                x={toX(tick)}
                y={VIEW_HEIGHT - PAD_BOTTOM + 18}
                textAnchor="middle"
                className="fill-fg-subtle font-mono text-[12px]"
              >
                {logX ? formatLogTick(tick) : formatNumber(tick, 2)}
              </text>
            </g>
          ))}

          {yTicks.map((tick) => (
            <g key={`y-${String(tick)}`}>
              <path
                d={`M${String(PAD_LEFT)} ${toY(tick).toFixed(2)}h${String(PLOT_WIDTH)}`}
                stroke="var(--line)"
                strokeWidth={1}
                fill="none"
              />
              <text
                x={PAD_LEFT - 8}
                y={toY(tick) + 4}
                textAnchor="end"
                className="fill-fg-subtle font-mono text-[12px]"
              >
                {formatNumber(tick, yTickDecimals)}
              </text>
            </g>
          ))}

          <path
            d={`M${String(PAD_LEFT)} ${String(PAD_TOP)}v${String(PLOT_HEIGHT)}h${String(PLOT_WIDTH)}`}
            stroke="var(--line-strong)"
            strokeWidth={1}
            fill="none"
          />

          {referenceLines.map((line) => {
            const coordinate = line.axis === 'x' ? toX(line.value) : toY(line.value);
            const path =
              line.axis === 'x'
                ? `M${coordinate.toFixed(2)} ${String(PAD_TOP)}v${String(PLOT_HEIGHT)}`
                : `M${String(PAD_LEFT)} ${coordinate.toFixed(2)}h${String(PLOT_WIDTH)}`;
            return (
              <g key={`${line.axis}-${line.label}`}>
                <path d={path} stroke="var(--accent)" strokeWidth={1} strokeDasharray="4 4" fill="none" />
                <text
                  x={line.axis === 'x' ? coordinate + 6 : PAD_LEFT + 6}
                  y={line.axis === 'x' ? PAD_TOP + 14 : coordinate - 6}
                  className="fill-accent font-mono text-[12px]"
                >
                  {line.label}
                </text>
              </g>
            );
          })}

          {drawable.map((item, seriesIndex) => {
            const tone = TONE_VAR[item.tone ?? 'data-1'];
            const shape = markerOf(item, seriesIndex);

            return (
              <g key={item.label}>
                {item.points.map((point, pointIndex) => (
                  <g
                    key={`${String(pointIndex)}-${String(point.x)}`}
                    className="cursor-pointer"
                    onPointerEnter={() => {
                      setHovered({ seriesIndex, pointIndex });
                    }}
                    onPointerLeave={() => {
                      setHovered(null);
                    }}
                  >
                    <MarkerGlyph
                      shape={shape}
                      x={toX(point.x)}
                      y={toY(point.y)}
                      size={POINT_RADIUS}
                      fill={tone}
                      stroke="var(--bg)"
                    />
                  </g>
                ))}
              </g>
            );
          })}

          {/* 静态点标注：靠右的点把标签放左侧（避免越出画布），靠上的点放下方。
              只在调用方明确要求时渲染；hover 读数仍保留，两者互为补充。 */}
          {showPointLabels
            ? drawable.flatMap((item, seriesIndex) =>
                item.points.map((point, pointIndex) => {
                  if (point.label === undefined) {
                    return null;
                  }
                  const pointX = toX(point.x);
                  const pointY = toY(point.y);
                  const anchorEnd = pointX > PAD_LEFT + PLOT_WIDTH * 0.72;
                  const placeBelow = pointY - 10 < PAD_TOP + 12;

                  return (
                    <text
                      key={`point-label-${String(seriesIndex)}-${String(pointIndex)}`}
                      x={anchorEnd ? pointX - 8 : pointX + 8}
                      y={placeBelow ? pointY + 20 : pointY - 10}
                      textAnchor={anchorEnd ? 'end' : 'start'}
                      className="pointer-events-none fill-fg font-mono text-[12px]"
                    >
                      {point.valueLabel === undefined ? point.label : `${point.label} ${point.valueLabel}`}
                    </text>
                  );
                }),
              )
            : null}

          <text
            x={PAD_LEFT + PLOT_WIDTH / 2}
            y={VIEW_HEIGHT - 8}
            textAnchor="middle"
            className="fill-fg-muted font-mono text-[12px]"
          >
            {xLabel}
          </text>
          {xNote === undefined ? null : (
            <text
              x={PAD_LEFT + PLOT_WIDTH}
              y={VIEW_HEIGHT - 8}
              textAnchor="end"
              className="fill-fg-subtle font-mono text-[12px]"
            >
              {xNote}
            </text>
          )}
          <text
            x={-(PAD_TOP + PLOT_HEIGHT / 2)}
            y={16}
            textAnchor="middle"
            transform="rotate(-90)"
            className="fill-fg-muted font-mono text-[12px]"
          >
            {yLabel}
          </text>
        </svg>

        {activePoint === undefined ? null : (
          <div
            role="status"
            className="pointer-events-none absolute top-2 right-2 rounded-md border border-line bg-bg-elevated px-2.5 py-1.5 text-xs shadow-raised"
          >
            <span className="font-medium text-fg">{activeSeries?.label}</span>
            {activePoint.label === undefined ? null : (
              <span className="ml-2 text-fg-muted">{activePoint.label}</span>
            )}
            <span className="ml-2 font-mono text-fg-muted tabular">
              {formatNumber(activePoint.x, 2)} / {formatNumber(activePoint.y, 2)}
            </span>
          </div>
        )}
      </div>

      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
        {drawable.map((item, index) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            <svg
              aria-hidden="true"
              width={LEGEND_SIZE}
              height={LEGEND_SIZE}
              viewBox={`0 0 ${String(LEGEND_SIZE)} ${String(LEGEND_SIZE)}`}
            >
              <MarkerGlyph
                shape={markerOf(item, index)}
                x={LEGEND_SIZE / 2}
                y={LEGEND_SIZE / 2}
                size={LEGEND_SIZE / 2 - 1}
                fill={TONE_VAR[item.tone ?? 'data-1']}
                stroke="var(--bg)"
              />
            </svg>
            {item.label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
ScatterPlot.displayName = 'ScatterPlot';
