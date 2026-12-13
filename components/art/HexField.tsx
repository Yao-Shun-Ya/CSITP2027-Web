'use client';

import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface HexFieldProps {
  className?: string;
  rows?: number;
  cols?: number;
}

interface HexCell {
  cx: number;
  cy: number;
  points: string;
}

const RADIUS = 10;
const HEX_WIDTH = Math.sqrt(3) * RADIUS;
const ROW_HEIGHT = RADIUS * 1.5;
/** 格数上限：超过这个量级，DOM 与每帧样式写入都会开始拖慢主线程。 */
const MAX_ROWS = 12;
const MAX_COLS = 12;
const FALLOFF_RADIUS = 160;
const OPACITY = `calc(0.14 + 0.86 * (1 - min(1, var(--d, 999) / ${String(FALLOFF_RADIUS)})))`;

function buildHexes(rows: number, cols: number): { cells: HexCell[]; width: number; height: number } {
  const cells: HexCell[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const offset = row % 2 === 1 ? HEX_WIDTH / 2 : 0;
      const cx = HEX_WIDTH / 2 + col * HEX_WIDTH + offset;
      const cy = RADIUS + row * ROW_HEIGHT;
      const vertices: string[] = [];

      for (let i = 0; i < 6; i += 1) {
        const angle = (Math.PI / 180) * (60 * i - 30);
        vertices.push(
          `${(cx + RADIUS * Math.cos(angle)).toFixed(2)},${(cy + RADIUS * Math.sin(angle)).toFixed(2)}`,
        );
      }

      cells.push({ cx, cy, points: vertices.join(' ') });
    }
  }

  return {
    cells,
    width: cols * HEX_WIDTH + HEX_WIDTH / 2,
    height: rows * ROW_HEIGHT + RADIUS,
  };
}

/**
 * 六边形场：指针靠近时相邻格按距离衰减。
 * 距离在 rAF 里直接写进每格的 --d，React 一次都不重渲染；
 * 亮度公式交给 CSS 的 calc/min，浏览器自己算。
 */
export function HexField({ className, rows = 8, cols = 12 }: HexFieldProps): ReactNode {
  const safeRows = Math.min(MAX_ROWS, Math.max(1, rows));
  const safeCols = Math.min(MAX_COLS, Math.max(1, cols));
  const { cells, width, height } = useMemo(
    () => buildHexes(safeRows, safeCols),
    [safeRows, safeCols],
  );
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (svg === null) {
      return;
    }

    const polygons = Array.from(svg.querySelectorAll('polygon'));
    let rafId = 0;
    let clientX = 0;
    let clientY = 0;

    const flush = (): void => {
      rafId = 0;
      const rect = svg.getBoundingClientRect();
      // viewBox 用 meet 缩放：先求统一比例，再减掉居中留白，才能把屏幕坐标换回视图坐标。
      const scale = Math.min(rect.width / width, rect.height / height);
      const offsetX = (rect.width - width * scale) / 2;
      const offsetY = (rect.height - height * scale) / 2;
      const localX = (clientX - rect.left - offsetX) / scale;
      const localY = (clientY - rect.top - offsetY) / scale;

      svg.style.setProperty('--mx', localX.toFixed(1));
      svg.style.setProperty('--my', localY.toFixed(1));

      for (let index = 0; index < cells.length; index += 1) {
        const cell = cells[index];
        const polygon = polygons[index];
        if (cell === undefined || polygon === undefined) {
          continue;
        }
        const dx = cell.cx - localX;
        const dy = cell.cy - localY;
        polygon.style.setProperty('--d', Math.sqrt(dx * dx + dy * dy).toFixed(1));
      }
    };

    const onPointerMove = (event: PointerEvent): void => {
      clientX = event.clientX;
      clientY = event.clientY;
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [cells, height, width]);

  return (
    <svg
      ref={svgRef}
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      className={cn('pointer-events-none absolute inset-0 size-full', className)}
    >
      {cells.map((cell, index) => (
        <polygon
          key={index}
          points={cell.points}
          fill="var(--brand)"
          stroke="var(--line)"
          strokeWidth={0.6}
          style={{ opacity: OPACITY }}
        />
      ))}
    </svg>
  );
}
HexField.displayName = 'HexField';
