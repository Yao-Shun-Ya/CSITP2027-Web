'use client';

import { useRef, useState, type ReactNode } from 'react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/components/ui/cn';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export type PulseTone = 'brand' | 'accent' | 'ok' | 'warn' | 'danger';

export interface PulseEvent {
  id: string;
  at: string;
  title: string;
  detail?: string;
  tone?: PulseTone;
  pulse?: boolean;
}

export interface PulseTimelineProps {
  events: PulseEvent[];
  ariaLabel: string;
  expandLabel: string;
  collapseLabel: string;
  /** tone 缺省时的徽章文字（中文页「事件」/ 英文页「Event」）。 */
  eventLabel: string;
  /**
   * 每种语气的人读标签。裸 tone token（brand / danger…）是内部枚举，不该直接印在页面上；
   * 文案由调用方给，组件不持有任何语言字符串。
   */
  toneLabels: Record<PulseTone, string>;
}

const TONE_VAR: Record<PulseTone, string> = {
  brand: 'var(--brand)',
  accent: 'var(--accent)',
  ok: 'var(--ok)',
  warn: 'var(--warn)',
  danger: 'var(--danger)',
};

export function PulseTimeline({
  events,
  ariaLabel,
  expandLabel,
  collapseLabel,
  eventLabel,
  toneLabels,
}: PulseTimelineProps): ReactNode {
  const containerRef = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 80%', 'end 60%'],
  });
  const fill = useSpring(scrollYProgress, { stiffness: 180, damping: 28 });
  const fillScale = useTransform(fill, [0, 1], [0, 1]);

  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <ol ref={containerRef} aria-label={ariaLabel} className="relative flex flex-col gap-8 pl-8">
      {/* 轴线：底轨常驻，填充随滚动推进 */}
      <span aria-hidden="true" className="absolute top-2 bottom-2 left-2 w-px bg-line" />
      <motion.span
        aria-hidden="true"
        className="absolute top-2 bottom-2 left-2 w-px origin-top bg-brand"
        style={{ scaleY: fillScale }}
      />

      {events.map((event, index) => {
        const tone = event.tone ?? 'brand';
        const isOpen = expanded === event.id;

        return (
          <motion.li
            key={event.id}
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-10% 0px' }}
            transition={{ duration: 0.45, ease: EASE, delay: Math.min(index, 6) * 0.05 }}
            className="relative flex flex-col gap-2"
          >
            <span
              aria-hidden="true"
              className={cn('absolute top-1.5 -left-8 size-3 rounded-full', event.pulse === true && 'ring-1 ring-accent')}
              style={{ backgroundColor: TONE_VAR[tone] }}
            />

            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-mono text-xs text-fg-subtle tabular">{event.at}</span>
              <Badge variant={tone === 'brand' ? 'brand' : tone === 'accent' ? 'accent' : tone === 'ok' ? 'ok' : tone === 'warn' ? 'warn' : 'danger'}>
                {event.tone === undefined ? eventLabel : toneLabels[tone]}
              </Badge>
            </div>

            <h3 className="font-serif text-lg leading-snug font-semibold text-fg">{event.title}</h3>

            {event.detail === undefined ? null : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setExpanded(isOpen ? null : event.id);
                  }}
                  aria-expanded={isOpen}
                  className={cn(
                    'flex w-fit items-center gap-1.5 text-sm text-fg-muted transition-colors duration-fast hover:text-fg',
                    'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
                  )}
                >
                  {isOpen ? collapseLabel : expandLabel}
                  <ChevronDown
                    aria-hidden="true"
                    className={cn('size-4 transition-transform duration-fast', isOpen && 'rotate-180')}
                  />
                </button>

                {isOpen ? (
                  <motion.p
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    transition={{ duration: 0.3, ease: EASE }}
                    className="overflow-hidden text-sm leading-relaxed text-fg-muted"
                  >
                    {event.detail}
                  </motion.p>
                ) : null}
              </>
            )}
          </motion.li>
        );
      })}
    </ol>
  );
}
PulseTimeline.displayName = 'PulseTimeline';
