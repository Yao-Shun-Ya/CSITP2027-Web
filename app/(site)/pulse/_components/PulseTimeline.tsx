'use client';

import { useRef, useState, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/components/ui/cn';
import { useI18n } from '@/lib/i18n/provider';

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** 事件左栏既可能是具体日期，也可能是「前期工作 / 近期」这种分组名；只有日期才进 <time>。 */
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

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
  // 降级：入场位移与展开动画都直接落到终态（SSR 残留由 globals.css 的 data-motion-pulse 兜底）。
  const reduced = useReducedMotion() === true;
  const { locale } = useI18n();
  /** 按钮的可访问名要带上条目标题：页面上同时存在多个「展开」，读屏列表里才能区分。 */
  const withTitle = (label: string, title: string): string =>
    locale === 'en' ? `${label}: ${title}` : `${label}：${title}`;

  return (
    <ol
      ref={containerRef}
      data-motion-pulse=""
      aria-label={ariaLabel}
      className="relative flex flex-col gap-8 pl-8"
    >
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
            initial={reduced ? false : { opacity: 0, x: 24 }}
            whileInView={reduced ? undefined : { opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-10% 0px' }}
            transition={reduced ? { duration: 0 } : { duration: 0.45, ease: EASE, delay: Math.min(index, 6) * 0.05 }}
            className="relative flex flex-col gap-2"
          >
            <span
              aria-hidden="true"
              className={cn('absolute top-1.5 -left-8 size-3 rounded-full', event.pulse === true && 'ring-1 ring-accent')}
              style={{ backgroundColor: TONE_VAR[tone] }}
            />

            <div className="flex flex-wrap items-baseline gap-3">
              {ISO_DATE.test(event.at) ? (
                <time dateTime={event.at} className="font-mono text-xs whitespace-nowrap text-fg-subtle tabular">
                  {event.at}
                </time>
              ) : (
                <span className="font-mono text-xs whitespace-nowrap text-fg-subtle tabular">{event.at}</span>
              )}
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
                  aria-label={withTitle(isOpen ? collapseLabel : expandLabel, event.title)}
                  className={cn(
                    'flex w-fit items-center gap-1.5 text-sm text-fg-muted transition-colors duration-fast hover:text-fg',
                    '[@media(pointer:coarse)]:min-h-11',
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
                    initial={reduced ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    transition={reduced ? { duration: 0 } : { duration: 0.3, ease: EASE }}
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
