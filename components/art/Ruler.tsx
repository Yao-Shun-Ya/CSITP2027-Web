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
/** 端标签收进画布内的安全距离：离两端不足这个宽度时改用 start/end 锚点。 */
const EDGE_ANCHOR_ZONE = 48;
/** 标签与游标竖线的最小间隙（用户单位）。 */
const CURSOR_LABEL_GAP = 8;

interface RulerLabel {
  x: number;
  text: string;
}

/**
 * 刻度尺：刻度与读数全部来自 props，组件里没有任何写死的量。
 *
 * 标签布局约束（V-6）：
 * - 同值 mark 只画一个标签，多个 label 用「 · 」合并，避免同 x 叠字；
 * - 两端标签按位置换 start / end 锚点，保证文字收在画布内、不被游标竖线穿过；
 * - 标签字号 12px，与全站脚注最小字号一致（SVG 里是 12 个用户单位）。
 */
export function Ruler({ marks, min, max, cursor, className, ariaLabel = '刻度尺' }: RulerProps): ReactNode {
  const span = max - min === 0 ? 1 : max - min;
  const toX = (value: number): number =>
    PADDING + ((value - min) / span) * (VIEW_WIDTH - PADDING * 2);

  // 同值 marks 合并成一个标签；值相同 → x 相同，多个 label 会叠在一处。
  const labels: RulerLabel[] = [];
  for (const mark of marks) {
    if (mark.label === undefined) {
      continue;
    }
    const x = toX(mark.value);
    const existing = labels.find((item) => Math.abs(item.x - x) < 0.5);
    if (existing === undefined) {
      labels.push({ x, text: mark.label });
    } else {
      existing.text = `${existing.text} · ${mark.label}`;
    }
  }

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
          <path
            key={`${String(index)}-${String(mark.value)}`}
            d={`M${x.toFixed(2)} ${String(BASELINE)}v${String(tall ? TICK_TALL : TICK_SHORT)}`}
            stroke="var(--line-strong)"
            strokeWidth={1}
            fill="none"
          />
        );
      })}
      {labels.map((label) => {
        let anchor: 'start' | 'middle' | 'end' =
          label.x <= PADDING + EDGE_ANCHOR_ZONE
            ? 'start'
            : label.x >= VIEW_WIDTH - PADDING - EDGE_ANCHOR_ZONE
              ? 'end'
              : 'middle';
        // 游标正好落在有标签的刻度上时，把标签让开 8 个用户单位，别让游标竖线穿过文字。
        const onCursor = cursor !== undefined && Math.abs(toX(cursor) - label.x) < 0.5;
        let textX = label.x;
        if (onCursor) {
          anchor = label.x > VIEW_WIDTH / 2 ? 'end' : 'start';
          textX = label.x > VIEW_WIDTH / 2 ? label.x - CURSOR_LABEL_GAP : label.x + CURSOR_LABEL_GAP;
        }
        return (
          <text
            key={label.text}
            x={textX}
            y={BASELINE + TICK_TALL + 14}
            textAnchor={anchor}
            className="fill-fg-muted font-mono text-[12px]"
          >
            {label.text}
          </text>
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
