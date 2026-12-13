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

export interface ScatterPlotProps {
  series: ScatterSeries[];
  xLabel: string;
  yLabel: string;
  xDomain?: [number, number];
  yDomain?: [number, number];
  referenceLines?: ScatterReferenceLine[];
  className?: string;
  ariaLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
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

/** 结论式描述：每个序列的点数与自己 x / y 的范围，不做趋势解读。 */
function describeSeries(drawable: readonly ScatterSeries[], xLabel: string, yLabel: string): string {
  return drawable
    .map((item) => {
      const xs = item.points.map((point) => point.x);
      const ys = item.points.map((point) => point.y);

      return `${item.label} · n=${String(item.points.length)} · ${xLabel} ${formatNumber(Math.min(...xs), 2)}–${formatNumber(Math.max(...xs), 2)}，${yLabel} ${formatNumber(Math.min(...ys), 2)}–${formatNumber(Math.max(...ys), 2)}`;
    })
    .join('；');
}

export function ScatterPlot({
  series,
  xLabel,
  yLabel,
  xDomain,
  yDomain,
  referenceLines = [],
  className,
  ariaLabel = 'Scatter plot',
  emptyTitle,
  emptyDescription,
}: ScatterPlotProps): ReactNode {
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

  const toX = (value: number): number => PAD_LEFT + ((value - xMin) / xSpan) * PLOT_WIDTH;
  const toY = (value: number): number => PAD_TOP + (1 - (value - yMin) / ySpan) * PLOT_HEIGHT;
  const xTicks = Array.from({ length: TICK_COUNT + 1 }, (_, index) => xMin + (xSpan / TICK_COUNT) * index);
  const yTicks = Array.from({ length: TICK_COUNT + 1 }, (_, index) => yMin + (ySpan / TICK_COUNT) * index);

  const activeSeries = hovered === null ? undefined : drawable[hovered.seriesIndex];
  const activePoint = activeSeries?.points[hovered?.pointIndex ?? 0];
  const description = describeSeries(drawable, xLabel, yLabel);

  return (
    <figure className={cn('relative flex flex-col gap-3', className)}>
      <div className="relative">
        <svg
          role="img"
          aria-label={`${ariaLabel}：${description}`}
          viewBox={`0 0 ${String(VIEW_WIDTH)} ${String(VIEW_HEIGHT)}`}
          className="h-auto w-full"
        >
          <title>{ariaLabel}</title>
          <desc>{description}</desc>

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
                y={VIEW_HEIGHT - PAD_BOTTOM + 16}
                textAnchor="middle"
                className="fill-fg-subtle font-mono text-[10px]"
              >
                {formatNumber(tick, 2)}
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
                y={toY(tick) + 3}
                textAnchor="end"
                className="fill-fg-subtle font-mono text-[10px]"
              >
                {formatNumber(tick, 2)}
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
                  y={line.axis === 'x' ? PAD_TOP + 12 : coordinate - 6}
                  className="fill-accent font-mono text-[10px]"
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

          <text
            x={PAD_LEFT + PLOT_WIDTH / 2}
            y={VIEW_HEIGHT - 8}
            textAnchor="middle"
            className="fill-fg-muted font-mono text-[11px]"
          >
            {xLabel}
          </text>
          <text
            x={-(PAD_TOP + PLOT_HEIGHT / 2)}
            y={16}
            textAnchor="middle"
            transform="rotate(-90)"
            className="fill-fg-muted font-mono text-[11px]"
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
