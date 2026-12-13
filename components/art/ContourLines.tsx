'use client';

import { useCallback, useEffect, type ReactNode } from 'react';
import { createNoise3D } from 'simplex-noise';
import { useMotionValue } from 'motion/react';
import { useCanvasLoop } from '@/components/motion/useCanvasLoop';
import { readToken } from './readToken';
import { cn } from '@/components/ui/cn';

export interface ContourLinesProps {
  className?: string;
  /** 等值线层数。 */
  lines?: number;
  speed?: number;
  interactive?: boolean;
}

const COLS = 44;
const ROWS = 22;
const FIELD_SIZE = (COLS + 1) * (ROWS + 1);
const DEFAULT_LINES = 7;
const DEFAULT_SPEED = 0.12;
const NOISE_SCALE = 0.045;
const POINTER_LERP = 0.05;
const PHASE_GAIN = 1.8;

const noise = createNoise3D();
/** 标量场缓冲：每帧原地重写，避免每帧分配。 */
const field = new Float32Array(FIELD_SIZE);

function safeRatio(numerator: number, denominator: number): number {
  if (Math.abs(denominator) < 1e-6) {
    return 0.5;
  }
  return Math.min(1, Math.max(0, numerator / denominator));
}

/** 边的编号：0 上、1 右、2 下、3 左。 */
function edgePoint(
  edge: number,
  v0: number,
  v1: number,
  v2: number,
  v3: number,
  level: number,
  x: number,
  y: number,
  cellW: number,
  cellH: number,
): [number, number] {
  switch (edge) {
    case 0:
      return [x + safeRatio(level - v0, v1 - v0) * cellW, y];
    case 1:
      return [x + cellW, y + safeRatio(level - v1, v2 - v1) * cellH];
    case 2:
      return [x + safeRatio(level - v3, v2 - v3) * cellW, y + cellH];
    default:
      return [x, y + safeRatio(level - v0, v3 - v0) * cellH];
  }
}

/** marching squares 查表：角位序为 左上(8) 右上(4) 右下(2) 左下(1)。 */
const SEGMENTS: readonly (readonly (readonly [number, number])[])[] = [
  [],
  [[3, 0]],
  [[0, 1]],
  [[3, 1]],
  [[1, 2]],
  [
    [3, 0],
    [1, 2],
  ],
  [[0, 2]],
  [[3, 2]],
  [[2, 3]],
  [[0, 2]],
  [
    [0, 1],
    [2, 3],
  ],
  [[1, 2]],
  [[1, 3]],
  [[0, 1]],
  [[3, 0]],
  [],
];

export function ContourLines({
  className,
  lines = DEFAULT_LINES,
  speed = DEFAULT_SPEED,
  interactive = true,
}: ContourLinesProps): ReactNode {
  // 目标点与当前点都放 MotionValue：指针移动完全不触发 React 重渲染。
  const targetX = useMotionValue(0.5);
  const targetY = useMotionValue(0.5);
  const currentX = useMotionValue(0.5);
  const currentY = useMotionValue(0.5);

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, t: number, w: number, h: number): void => {
      currentX.set(currentX.get() + (targetX.get() - currentX.get()) * POINTER_LERP);
      currentY.set(currentY.get() + (targetY.get() - currentY.get()) * POINTER_LERP);
      const phase = ((currentX.get() - 0.5) + (currentY.get() - 0.5)) * PHASE_GAIN;
      const time = t * speed + phase;

      const cellW = w / COLS;
      const cellH = h / ROWS;

      for (let row = 0; row <= ROWS; row += 1) {
        for (let col = 0; col <= COLS; col += 1) {
          field[row * (COLS + 1) + col] = noise(
            col * cellW * NOISE_SCALE,
            row * cellH * NOISE_SCALE,
            time,
          );
        }
      }

      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;
      ctx.strokeStyle = readToken('--brand');

      for (let layer = 0; layer < lines; layer += 1) {
        const level = -0.9 + (1.8 * (layer + 0.5)) / lines;
        ctx.globalAlpha = 0.16 + (0.34 * (layer + 1)) / lines;
        ctx.beginPath();

        for (let row = 0; row < ROWS; row += 1) {
          for (let col = 0; col < COLS; col += 1) {
            const index = row * (COLS + 1) + col;
            const v0 = field[index] ?? 0;
            const v1 = field[index + 1] ?? 0;
            const v2 = field[index + COLS + 2] ?? 0;
            const v3 = field[index + COLS + 1] ?? 0;
            const mask =
              (v0 > level ? 8 : 0) | (v1 > level ? 4 : 0) | (v2 > level ? 2 : 0) | (v3 > level ? 1 : 0);
            const segments = SEGMENTS[mask] ?? [];
            const x = col * cellW;
            const y = row * cellH;

            for (const segment of segments) {
              const from = edgePoint(segment[0], v0, v1, v2, v3, level, x, y, cellW, cellH);
              const to = edgePoint(segment[1], v0, v1, v2, v3, level, x, y, cellW, cellH);
              ctx.moveTo(from[0], from[1]);
              ctx.lineTo(to[0], to[1]);
            }
          }
        }

        ctx.stroke();
      }

      ctx.globalAlpha = 1;
    },
    [currentX, currentY, lines, speed, targetX, targetY],
  );

  const { ref } = useCanvasLoop({ draw });

  useEffect(() => {
    if (!interactive) {
      return;
    }

    const onPointerMove = (event: PointerEvent): void => {
      targetX.set(event.clientX / window.innerWidth);
      targetY.set(event.clientY / window.innerHeight);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [interactive, targetX, targetY]);

  return (
    <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0', className)}>
      <canvas ref={ref} className="size-full" />
    </div>
  );
}
ContourLines.displayName = 'ContourLines';
