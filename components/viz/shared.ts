// 图表层共享的两件小事：语义色 → CSS 变量、数字格式化。
// 图表只吃 props，颜色一律走变量，格式化统一用同一个 locale，避免各组件各写一套。

export type VizTone =
  | 'brand'
  | 'accent'
  | 'ok'
  | 'warn'
  | 'danger'
  | 'info'
  | 'data-1'
  | 'data-2'
  | 'data-3'
  | 'data-4'
  | 'data-5';

export const TONE_VAR: Record<VizTone, string> = {
  brand: 'var(--brand)',
  accent: 'var(--accent)',
  ok: 'var(--ok)',
  warn: 'var(--warn)',
  danger: 'var(--danger)',
  info: 'var(--info)',
  'data-1': 'var(--data-1)',
  'data-2': 'var(--data-2)',
  'data-3': 'var(--data-3)',
  'data-4': 'var(--data-4)',
  'data-5': 'var(--data-5)',
};

const formatterCache = new Map<number, Intl.NumberFormat>();

function getFormatter(decimals: number): Intl.NumberFormat {
  const cached = formatterCache.get(decimals);
  if (cached !== undefined) {
    return cached;
  }
  const created = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  formatterCache.set(decimals, created);

  return created;
}

export function formatNumber(value: number, decimals = 0, unit?: string): string {
  const text = getFormatter(decimals).format(value);

  return unit === undefined || unit.length === 0 ? text : `${text} ${unit}`;
}

/** 线性插值：在已排序的 xs 里找 value 对应的 ys。 */
export function interpolateAt(
  points: readonly { x: number; y: number }[],
  value: number,
): { x: number; y: number } | null {
  if (points.length === 0) {
    return null;
  }

  const first = points[0];
  const last = points[points.length - 1];
  if (first === undefined || last === undefined) {
    return null;
  }
  if (value <= first.x) {
    return first;
  }
  if (value >= last.x) {
    return last;
  }

  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    if (previous === undefined || current === undefined) {
      continue;
    }
    if (value >= previous.x && value <= current.x) {
      const span = current.x - previous.x;
      const ratio = span === 0 ? 0 : (value - previous.x) / span;
      return { x: value, y: previous.y + (current.y - previous.y) * ratio };
    }
  }

  return last;
}
