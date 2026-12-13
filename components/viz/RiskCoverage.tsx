'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/components/ui/cn';
import { formatNumber, interpolateAt, TONE_VAR, type VizTone } from './shared';

export interface RiskCoveragePoint {
  risk: number;
  coverage: number;
}

export interface RiskCoverageSeries {
  label: string;
  points: RiskCoveragePoint[];
  tone?: VizTone;
}

export interface RiskCoverageProps {
  series: RiskCoverageSeries[];
  riskBudget?: number;
  highlightCoverage?: number;
  className?: string;
  ariaLabel?: string;
}

const VIEW_WIDTH = 640;
const VIEW_HEIGHT = 360;
const PAD_LEFT = 56;
const PAD_RIGHT = 20;
const PAD_TOP = 20;
const PAD_BOTTOM = 44;
const PLOT_WIDTH = VIEW_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = VIEW_HEIGHT - PAD_TOP - PAD_BOTTOM;
const TICK_COUNT = 4;
const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const DRAW_DURATION = 1.1;

/** 线型是第二编码：灰度打印与色觉障碍下，序列仍靠实线/虚线/点线区分。 */
const LINE_DASHES: readonly (string | undefined)[] = [undefined, '7 4', '2 3', '10 3 2 3'];

function dashOf(index: number): string | undefined {
  return LINE_DASHES[index % LINE_DASHES.length];
}

function describe(drawable: readonly RiskCoverageSeries[], riskBudget: number | undefined): string {
  const parts = drawable.map((item) => {
    const sorted = [...item.points].sort((a, b) => a.risk - b.risk);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];

    return `${item.label} · n=${String(item.points.length)} · risk ${formatNumber(first?.risk ?? 0, 2)}–${formatNumber(last?.risk ?? 0, 2)}，覆盖率 ${formatNumber(first?.coverage ?? 0, 2)}–${formatNumber(last?.coverage ?? 0, 2)}`;
  });

  if (riskBudget !== undefined) {
    parts.push(`risk budget ${formatNumber(riskBudget, 2)}`);
  }

  return parts.join('；');
}

export function RiskCoverage({
  series,
  riskBudget,
  highlightCoverage,
  className,
  ariaLabel = 'Risk–coverage curve',
}: RiskCoverageProps): ReactNode {
  const reduced = useReducedMotion() === true;
  const drawable = series.filter((item) => item.points.length > 0);

  if (drawable.length === 0) {
    return <EmptyState title="暂无曲线" description="这一组 risk–coverage 还没有可展示的点。" className={className} />;
  }

  const risks = drawable.flatMap((item) => item.points.map((point) => point.risk));
  const coverages = drawable.flatMap((item) => item.points.map((point) => point.coverage));
  const xMax = Math.max(riskBudget ?? 0, ...risks, 1) * 1.05;
  const yMax = Math.max(...coverages, 1);

  const toX = (risk: number): number => PAD_LEFT + (risk / xMax) * PLOT_WIDTH;
  const toY = (coverage: number): number => PAD_TOP + (1 - coverage / yMax) * PLOT_HEIGHT;

  const xTicks = Array.from({ length: TICK_COUNT + 1 }, (_, index) => (xMax / TICK_COUNT) * index);
  const yTicks = Array.from({ length: TICK_COUNT + 1 }, (_, index) => (yMax / TICK_COUNT) * index);
  const description = describe(drawable, riskBudget);

  return (
    <figure className={cn('flex flex-col gap-3', className)}>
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

        {highlightCoverage === undefined ? null : (
          <g>
            <path
              d={`M${String(PAD_LEFT)} ${toY(highlightCoverage).toFixed(2)}h${String(PLOT_WIDTH)}`}
              stroke="var(--accent)"
              strokeWidth={1}
              strokeDasharray="4 4"
              fill="none"
            />
            <text
              x={VIEW_WIDTH - PAD_RIGHT}
              y={toY(highlightCoverage) - 6}
              textAnchor="end"
              className="fill-accent font-mono text-[10px]"
            >
              {formatNumber(highlightCoverage, 2)}
            </text>
          </g>
        )}

        {riskBudget === undefined ? null : (
          <path
            d={`M${toX(riskBudget).toFixed(2)} ${String(PAD_TOP)}v${String(PLOT_HEIGHT)}`}
            stroke="var(--danger)"
            strokeWidth={1}
            strokeDasharray="4 4"
            fill="none"
          />
        )}

        {drawable.map((item, index) => {
          const sorted = [...item.points].sort((a, b) => a.risk - b.risk);
          const path = sorted
            .map((point, pointIndex) => `${pointIndex === 0 ? 'M' : 'L'}${toX(point.risk).toFixed(2)} ${toY(point.coverage).toFixed(2)}`)
            .join(' ');

          return (
            <motion.path
              key={item.label}
              d={path}
              fill="none"
              stroke={TONE_VAR[item.tone ?? 'data-1']}
              strokeWidth={2}
              strokeDasharray={dashOf(index)}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: DRAW_DURATION, ease: EASE }}
            />
          );
        })}

        {riskBudget === undefined
          ? null
          : drawable.map((item, index) => {
              const sorted = [...item.points].sort((a, b) => a.risk - b.risk);
              const hit = interpolateAt(
                sorted.map((point) => ({ x: point.risk, y: point.coverage })),
                riskBudget,
              );
              if (hit === null) {
                return null;
              }
              return (
                <g key={`hit-${item.label}`}>
                  <circle
                    cx={toX(hit.x)}
                    cy={toY(hit.y)}
                    r={3.5}
                    fill="var(--bg)"
                    stroke={TONE_VAR[item.tone ?? 'data-1']}
                    strokeWidth={2}
                  />
                  <text x={toX(hit.x) + 8} y={toY(hit.y) - 6} className="fill-fg font-mono text-[10px]">
                    {formatNumber(hit.y, 2)}
                    {index === 0 ? '' : ` · ${String(index + 1)}`}
                  </text>
                </g>
              );
            })}
      </svg>

      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
        {drawable.map((item, index) => (
          <span key={item.label} className="inline-flex items-center gap-1.5">
            <svg aria-hidden="true" width={18} height={8} viewBox="0 0 18 8">
              <line
                x1={1}
                y1={4}
                x2={17}
                y2={4}
                stroke={TONE_VAR[item.tone ?? 'data-1']}
                strokeWidth={2}
                strokeDasharray={dashOf(index)}
              />
            </svg>
            {item.label}
          </span>
        ))}
        {riskBudget === undefined ? null : (
          <span className="inline-flex items-center gap-1.5 text-danger">
            <span aria-hidden="true" className="h-0.5 w-3 bg-danger" />
            risk budget {formatNumber(riskBudget, 2)}
          </span>
        )}
      </figcaption>
    </figure>
  );
}
RiskCoverage.displayName = 'RiskCoverage';
