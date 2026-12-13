import type { ReactNode } from 'react';
import { cn } from '@/components/ui/cn';

export interface GridBackdropProps {
  className?: string;
  /** 单格边长（px）。 */
  cells?: number;
  showCrosshair?: boolean;
}

const DEFAULT_CELL = 48;
const CROSSHAIR_SIZE = 14;
const CROSSHAIR_HALF = CROSSHAIR_SIZE / 2;
const CROSSHAIR_PATH = `M0 ${String(CROSSHAIR_HALF)}h${String(CROSSHAIR_SIZE)}M${String(CROSSHAIR_HALF)} 0v${String(CROSSHAIR_SIZE)}`;

const CROSSHAIR_POSITIONS = [
  'top-6 left-6',
  'top-6 right-6',
  'bottom-6 left-6',
  'bottom-6 right-6',
] as const;

/** 十字准星：标出"我们在看哪里"，与影像设备的定位标记同构。 */
function CrosshairMarks(): ReactNode {
  return (
    <>
      {CROSSHAIR_POSITIONS.map((position) => (
        <svg
          key={position}
          aria-hidden="true"
          focusable="false"
          width={CROSSHAIR_SIZE}
          height={CROSSHAIR_SIZE}
          viewBox={`0 0 ${String(CROSSHAIR_SIZE)} ${String(CROSSHAIR_SIZE)}`}
          className={cn('absolute text-line-strong', position)}
        >
          <path d={CROSSHAIR_PATH} stroke="currentColor" strokeWidth={1} fill="none" />
        </svg>
      ))}
    </>
  );
}
CrosshairMarks.displayName = 'CrosshairMarks';

/** 坐标网格背景：网格本身是"可测量"的暗示，径向遮罩让它不抢正文。 */
export function GridBackdrop({
  className,
  cells = DEFAULT_CELL,
  showCrosshair = false,
}: GridBackdropProps): ReactNode {
  return (
    <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}>
      <div
        className="hairline-grid absolute inset-0"
        style={{
          backgroundSize: `${String(cells)}px ${String(cells)}px`,
          maskImage:
            'radial-gradient(ellipse 85% 75% at 50% 35%, black 30%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 75% at 50% 35%, black 30%, transparent 100%)',
        }}
      />
      {showCrosshair ? <CrosshairMarks /> : null}
    </div>
  );
}
GridBackdrop.displayName = 'GridBackdrop';
