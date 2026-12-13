'use client';

import { useId, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/components/ui/cn';
import { TONE_VAR, type VizTone } from '@/components/viz/shared';

export interface ReversalEvidence {
  label: string;
  value: string;
  unit?: string;
}

export interface ReversalCardLabels {
  /** 正面：「读者会得出的结论」 */
  naive: string;
  /** 展开按钮（收起态） */
  expand: string;
  /** 展开按钮（展开态） */
  collapse: string;
  /** 展开面板标题：「检查前置条件之后」 */
  audited: string;
  /** 脚注前缀：「验证范围：」 */
  scope: string;
}

export const REVERSAL_CARD_LABELS_ZH: ReversalCardLabels = {
  naive: '读者会得出的结论',
  expand: '展开检查后的结论',
  collapse: '收起检查后的结论',
  audited: '检查前置条件之后',
  scope: '验证范围：',
};

export const REVERSAL_CARD_LABELS_EN: ReversalCardLabels = {
  naive: 'The conclusion a reader would draw',
  expand: 'Show the audited conclusion',
  collapse: 'Hide the audited conclusion',
  audited: 'After checking the preconditions',
  scope: 'Validated scope: ',
};

export interface ReversalCardProps {
  code: string;
  title: string;
  naive: string;
  audited: string;
  scope: string;
  evidence: ReversalEvidence[];
  tone?: VizTone;
  index?: number;
  /**
   * 卡面固定文案的本地化。
   * 组件是 client 组件、拿不到服务端字典，所以语言只能由调用方传；
   * 不传时沿用中文（既有调用点零改动）。
   */
  labels?: ReversalCardLabels;
  className?: string;
}

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/**
 * 反转卡片：正面是"读者会得出的结论"，展开后是"检查前置条件之后的结论"。
 * 选展开而不是 3D 翻转：翻转会同时把两段文字藏起来，而这两段必须能对照着读。
 */
export function ReversalCard({
  code,
  title,
  naive,
  audited,
  scope,
  evidence,
  tone = 'brand',
  index,
  labels = REVERSAL_CARD_LABELS_ZH,
  className,
}: ReversalCardProps): ReactNode {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const reduced = useReducedMotion() === true;

  return (
    <article className={cn('surface-card spotlight flex flex-col gap-4 p-5', className)}>
      <header className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-1 size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: TONE_VAR[tone] }}
        />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="eyebrow text-fg-subtle">
            {index === undefined ? code : `${String(index + 1)} · ${code}`}
          </span>
          <h3 className="font-serif text-lg leading-snug font-semibold text-fg">{title}</h3>
        </div>
      </header>

      <div className="rounded-md border border-line bg-surface-2 p-3">
        <p className="eyebrow text-fg-subtle">{labels.naive}</p>
        <p className="mt-1 text-sm leading-relaxed text-fg-muted">{naive}</p>
      </div>

      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((value) => !value);
        }}
        className={cn(
          'inline-flex items-center gap-1.5 self-start rounded-md px-1 py-0.5 text-sm font-medium text-brand',
          'transition-colors duration-fast ease-out hover:text-fg',
          'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
        )}
      >
        <ChevronRight
          aria-hidden="true"
          className={cn('size-4 transition-transform duration-fast', open && 'rotate-90')}
        />
        {open ? labels.collapse : labels.expand}
      </button>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            id={panelId}
            key="audited"
            className="overflow-hidden"
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
          >
            <div className="flex flex-col gap-3 pt-1">
              <div className="rounded-md border border-brand/40 bg-brand-soft p-3">
                <p className="eyebrow text-brand">{labels.audited}</p>
                <p className="mt-1 text-sm leading-relaxed text-fg">{audited}</p>
              </div>

              <dl className="grid gap-2 sm:grid-cols-2">
                {evidence.map((item) => (
                  <div key={item.label} className="rounded-md border border-line px-3 py-2">
                    <dt className="text-xs text-fg-subtle">{item.label}</dt>
                    <dd className="font-mono text-sm text-fg tabular">
                      {item.value}
                      {item.unit === undefined ? null : (
                        <span className="ml-1 text-xs text-fg-muted">{item.unit}</span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>

              <p className="text-xs leading-relaxed text-fg-subtle">
          {labels.scope}
          {scope}
        </p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </article>
  );
}
ReversalCard.displayName = 'ReversalCard';
