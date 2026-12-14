'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export type RevealTag = 'div' | 'section' | 'article' | 'span' | 'li' | 'header' | 'footer';

export interface RevealProps {
  children: ReactNode;
  delay?: number;
  y?: number;
  blur?: number;
  className?: string;
  as?: RevealTag;
  once?: boolean;
}

const TAGS = {
  div: motion.div,
  section: motion.section,
  article: motion.article,
  span: motion.span,
  li: motion.li,
  header: motion.header,
  footer: motion.footer,
} as const;

const DURATION = 0.48;
const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/**
 * 次级动效 · 显影：模糊与对比度一起收束，像影像从显影液里出来。
 * 位移只保留很小的量（默认 12px）——位移大了是「飞进来」，不是「显影」。
 * 降级时只保留 opacity。
 */
export function Reveal({
  children,
  delay = 0,
  y = 12,
  blur = 6,
  className,
  as = 'div',
  once = true,
}: RevealProps): ReactNode {
  const reduced = useReducedMotion() === true;
  const Tag = TAGS[as];

  const initial = reduced
    ? { opacity: 0 }
    : { opacity: 0, y, filter: `blur(${String(blur)}px) contrast(0.9)` };
  const shown = reduced
    ? { opacity: 1 }
    : { opacity: 1, y: 0, filter: 'blur(0px) contrast(1)' };

  return (
    <Tag
      data-motion-reveal=""
      className={className}
      initial={initial}
      whileInView={shown}
      viewport={{ once, margin: '-12% 0px' }}
      transition={{ duration: DURATION, delay, ease: EASE }}
    >
      {children}
    </Tag>
  );
}
Reveal.displayName = 'Reveal';
