import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface RulerMark {
  value: number;
  label?: string;
}

export interface RulerProps {
  marks: RulerMark[];
  min: number;
  max: number;
  cursor?: number;
  className?: string;
  ariaLabel?: string;
}

const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 56;
const PADDING = 20;
const BASELINE = 22;
const TICK_TALL = 14;
const TICK_SHORT = 7;

/** 刻度尺：刻度与读数全部来自 props，组件里没有任何写死的量。 */
export function Ruler({ marks, min, max, cursor, className, ariaLabel = '刻度尺' }: RulerProps): ReactNode {
  const span = max - min === 0 ? 1 : max - min;
  const toX = (value: number): number =>
    PADDING + ((value - min) / span) * (VIEW_WIDTH - PADDING * 2);

  return (
    <svg
      role="img"
      aria-label={ariaLabel}
      viewBox={`0 0 ${String(VIEW_WIDTH)} ${String(VIEW_HEIGHT)}`}
      className={cn('h-auto w-full', className)}
    >
      <title>{ariaLabel}</title>
      <path
        d={`M${String(PADDING)} ${String(BASELINE)}h${String(VIEW_WIDTH - PADDING * 2)}`}
        stroke="var(--line-strong)"
        strokeWidth={1}
        fill="none"
      />
      {marks.map((mark, index) => {
        const x = toX(mark.value);
        const tall = mark.label !== undefined;
        return (
          <g key={`${String(index)}-${String(mark.value)}`}>
            <path
              d={`M${x.toFixed(2)} ${String(BASELINE)}v${String(tall ? TICK_TALL : TICK_SHORT)}`}
              stroke="var(--line-strong)"
              strokeWidth={1}
              fill="none"
            />
            {tall ? (
              <text
                x={x}
                y={BASELINE + TICK_TALL + 14}
                textAnchor="middle"
                className="fill-fg-muted font-mono text-[10px]"
              >
                {mark.label}
              </text>
            ) : null}
          </g>
        );
      })}
      {cursor === undefined ? null : (
        <g>
          <path
            d={`M${toX(cursor).toFixed(2)} ${String(BASELINE - 16)}v${String(VIEW_HEIGHT - BASELINE + 8)}`}
            stroke="var(--brand)"
            strokeWidth={1.5}
            fill="none"
          />
          <path
            d={`M${(toX(cursor) - 4).toFixed(2)} ${String(BASELINE - 18)}h8l-4 6z`}
            fill="var(--brand)"
          />
        </g>
      )}
    </svg>
  );
}
Ruler.displayName = 'Ruler';
