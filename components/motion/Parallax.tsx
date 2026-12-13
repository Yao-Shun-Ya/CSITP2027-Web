'use client';

import { useRef, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';

export interface ParallaxProps {
  children: ReactNode;
  /** 视差强度：0.15 表示整段滚动距离的 15%。 */
  speed?: number;
  className?: string;
}

/** 视差：位移完全由滚动进度驱动，降级时保持原位不位移。 */
export function Parallax({ children, speed = 0.15, className }: ParallaxProps): ReactNode {
  const reduced = useReducedMotion() === true;
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [-speed * 100, speed * 100]);

  return (
    <motion.div ref={ref} className={className} style={reduced ? undefined : { y }}>
      {children}
    </motion.div>
  );
}
Parallax.displayName = 'Parallax';
