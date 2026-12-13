'use client';

import { useCallback, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { cn } from '@/components/ui/cn';
import { VernierSlider } from './VernierSlider';

export interface CompareEvidence {
  label: string;
  value: string;
  unit?: string;
}

export interface CompareFilmLabels {
  naive: string;
  audited: string;
  scope: string;
  evidence: string;
  drag: string;
}

export interface CompareFilmProps {
  code: string;
  title: string;
  naive: string;
  audited: string;
  scope?: string;
  evidence?: CompareEvidence[];
  labels: CompareFilmLabels;
  className?: string;
}

const MIN_PERCENT = 30;
const MAX_PERCENT = 70;
const DEFAULT_PERCENT = 50;

/**
 * 对比片：一条反转 = 两张片子放在一起看。
 *
 * 左边是「读者会得出的结论」，右边是「检查前置条件之后」。
 * 中间那条线可以拖——它不是装饰，是影像科对比读片的动作：
 * 你必须把两张片子并排，才看得出差在哪里。
 *
 * 两段文字都完整可读（各自在自己的板内换行），拖动只改变两板的宽度比，
 * 不用裁切把句子截断。
 */
export function CompareFilm({
  code,
  title,
  naive,
  audited,
  scope,
  evidence,
  labels,
  className,
}: CompareFilmProps): ReactNode {
  const [percent, setPercent] = useState(DEFAULT_PERCENT);
  const [dragging, setDragging] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback((clientX: number): void => {
    const box = boxRef.current;
    if (box === null) {
      return;
    }
    const rect = box.getBoundingClientRect();
    if (rect.width === 0) {
      return;
    }
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setPercent(Math.min(MAX_PERCENT, Math.max(MIN_PERCENT, Math.round(raw))));
  }, []);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    draggingRef.current = true;
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
    updateFromClientX(event.clientX);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (draggingRef.current) {
      updateFromClientX(event.clientX);
    }
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>): void => {
    draggingRef.current = false;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <article className={cn('surface-card flex flex-col gap-5 p-5', className)}>
      <header className="flex flex-col gap-1">
        <span className="label-num text-fg-subtle">{code}</span>
        <h3 className="font-serif text-lg leading-[1.3] font-semibold text-fg">{title}</h3>
      </header>

      <div ref={boxRef} className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
        <div
          style={{ flexBasis: `${String(percent)}%` }}
          className="surface-paper spotlight flex min-w-0 flex-col gap-1.5 p-4"
        >
          <p className="eyebrow text-fg-subtle">{labels.naive}</p>
          <p className="text-sm leading-relaxed text-fg-muted">{naive}</p>
        </div>

        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={labels.drag}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={cn(
            'hidden shrink-0 cursor-col-resize touch-none items-center justify-center sm:flex',
            'w-5 text-line-strong transition-colors duration-fast hover:text-brand',
            dragging && 'text-brand',
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'h-full w-px bg-current transition-shadow duration-fast',
              dragging && 'shadow-[0_0_14px_currentColor]',
            )}
          />
        </div>

        <div
          style={{ flexBasis: `${String(100 - percent)}%` }}
          className="spotlight flex min-w-0 flex-col gap-1.5 rounded-lg border border-brand/30 bg-brand-soft p-4"
        >
          <p className="eyebrow text-brand">{labels.audited}</p>
          <p className="text-sm leading-relaxed text-fg">{audited}</p>
        </div>
      </div>

      <VernierSlider
        label={labels.drag}
        value={percent}
        min={MIN_PERCENT}
        max={MAX_PERCENT}
        step={1}
        snaps={[DEFAULT_PERCENT]}
        format={(current) => `${Math.round(current)}%`}
        onChange={(next) => {
          setPercent(Math.round(next));
        }}
      />

      {evidence === undefined || evidence.length === 0 ? null : (
        <dl className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
          {evidence.map((item) => (
            <div key={item.label} className="flex flex-col gap-0.5">
              <dt className="text-xs text-fg-subtle">{item.label}</dt>
              <dd className="label-num text-sm text-fg">
                {item.value}
                {item.unit === undefined ? null : (
                  <span className="ml-1 text-xs text-fg-muted">{item.unit}</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {scope === undefined ? null : (
        <p className="flex flex-wrap items-baseline gap-2 border-t border-line pt-3 text-xs text-fg-subtle">
          <span className="eyebrow">{labels.scope}</span>
          <span>{scope}</span>
        </p>
      )}
    </article>
  );
}
CompareFilm.displayName = 'CompareFilm';
