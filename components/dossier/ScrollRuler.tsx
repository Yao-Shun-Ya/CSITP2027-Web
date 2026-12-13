'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';

/**
 * 顶部进度刻度尺：滚动到哪里，尺子就量到哪里。
 * 它同时是「本页还有多长」的物理提示——和全站的标尺意象一致。
 */
export function ScrollRuler(): ReactNode {
  const reduced = useReducedMotion() === true;
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 26, mass: 0.3 });

  return (
    <div
      aria-hidden="true"
      data-print-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-16 z-30 h-2"
    >
      <div className="ruler-progress absolute inset-x-0 top-0 h-2 opacity-70" />
      <motion.div
        style={{ scaleX: reduced ? 1 : progress }}
        className="absolute inset-x-0 top-0 h-px origin-left bg-brand"
      />
    </div>
  );
}
ScrollRuler.displayName = 'ScrollRuler';
