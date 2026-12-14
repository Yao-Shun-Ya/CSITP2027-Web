'use client';

import type { CSSProperties, ReactNode } from 'react';
import { motion, useReducedMotion, type Variants } from 'motion/react';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@/components/ui/cn';
import { formatNumber } from './shared';

export interface WaterfallStep {
  label: string;
  value: number;
  delta?: number;
  note?: string;
  /**
   * 这一级自己的单位。台账里各级单位并不相同（cell / 次 / 次请求），
   * 用一个统一的 `unit` 会把「326,830 个唯一 cell」渲染成「326,830 次」——
   * 那正是 claims.json 里被明令禁止的写法。
   */
  unit?: string;
}

export interface WaterfallProps {
  steps: WaterfallStep[];
  unit?: string;
  className?: string;
  ariaLabel?: string;
  /**
   * 可读描述的本地化模板，用 `{n}` / `{label}` / `{value}` 三个占位符。
   *
   * ⚠️ 这里必须是**字符串**而不是函数：Waterfall 是 client 组件，
   * 函数无法从 Server Component 序列化过去（会抛
   * "Functions cannot be passed directly to Client Components"）。
   * 不传时使用中文默认模板（既有页面零改动）。
   */
  descriptionTemplate?: string;
}

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const STEP_DELAY = 0.12;

const LIST: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: STEP_DELAY } },
};

const ITEM: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

/** 调用台账瀑布：每一级都要同时给出累计值与增量，只给其中一个就会读错。 */
export function Waterfall({
  steps,
  unit,
  className,
  ariaLabel = 'Call ledger',
  descriptionTemplate,
}: WaterfallProps): ReactNode {
  const reduced = useReducedMotion() === true;

  if (steps.length === 0) {
    return <EmptyState title="No ledger yet" description="No call levels to show." className={className} />;
  }

  const ceiling = Math.max(...steps.map((step) => step.value), 1);
  const head = steps[0];
  if (head === undefined) {
    return <EmptyState title="暂无台账" description="还没有可展示的调用层级。" className={className} />;
  }
  const peak = steps.reduce((best, step) => (step.value > best.value ? step : best), head);
  // 结论式描述：一级一级读下来，读者先知道最高一级在哪，再决定要不要往下看。
  // 模板可由调用方本地化（用字符串 + 占位符，不能用函数——client 组件边界）。
  const peakValue = formatNumber(peak.value, 0, peak.unit ?? unit);
  const description = (descriptionTemplate ?? '{ariaLabel}：共 {n} 级；最高一级 {label} {value}')
    .replace(/\{ariaLabel\}/g, ariaLabel)
    .replace(/\{n\}/g, String(steps.length))
    .replace(/\{label\}/g, peak.label)
    .replace(/\{value\}/g, peakValue);

  return (
    <motion.ol
      data-motion-waterfall=""
      aria-label={description}
      className={cn('flex flex-col gap-2', className)}
      variants={reduced ? undefined : LIST}
      initial={reduced ? false : 'hidden'}
      whileInView={reduced ? undefined : 'show'}
      viewport={{ once: true, margin: '-10% 0px' }}
    >
      {steps.map((step, index) => {
        const ratio = ceiling === 0 ? 0 : Math.min(1, Math.max(0, step.value / ceiling));
        return (
          <motion.li
            key={`${String(index)}-${step.label}`}
            variants={reduced ? undefined : ITEM}
            className="surface-card flex flex-col gap-2 p-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="flex items-center gap-2 text-sm font-medium text-fg">
                <span className="font-mono text-xs text-fg-subtle tabular">{String(index + 1)}</span>
                {step.label}
              </span>
              <span className="flex items-baseline gap-2">
                {step.delta === undefined ? null : (
                  <span className="font-mono text-xs text-brand tabular">
                    +{formatNumber(step.delta, 0, step.unit ?? unit)}
                  </span>
                )}
                <span className="font-mono text-sm font-semibold text-fg tabular">
                  {formatNumber(step.value, 0, step.unit ?? unit)}
                </span>
              </span>
            </div>
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-surface-3">
              <motion.span
                aria-hidden="true"
                data-motion-bar=""
                className="absolute inset-y-0 left-0 origin-left rounded-full bg-brand"
                style={{ '--wf-ratio': ratio } as CSSProperties}
                initial={reduced ? false : { scaleX: 0 }}
                animate={{ scaleX: ratio }}
                transition={reduced ? { duration: 0 } : { duration: 0.6, ease: EASE }}
              />
            </div>
            {step.note === undefined ? null : (
              <p className="text-xs leading-relaxed text-fg-muted">{step.note}</p>
            )}
          </motion.li>
        );
      })}
    </motion.ol>
  );
}
Waterfall.displayName = 'Waterfall';
