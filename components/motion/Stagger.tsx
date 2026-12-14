'use client';

import type { ReactNode } from 'react';
import { motion, useReducedMotion, type Variants } from 'motion/react';

export interface StaggerProps {
  children: ReactNode;
  step?: number;
  delay?: number;
  className?: string;
}

export interface StaggerItemProps {
  children: ReactNode;
  className?: string;
  y?: number;
}

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];
const DURATION = 0.46;

/** 区块内错峰固定 60ms：再长就拖沓，再短就看不出来。 */
export function Stagger({ children, step = 0.06, delay = 0, className }: StaggerProps): ReactNode {
  const reduced = useReducedMotion() === true;
  const variants: Variants = {
    hidden: {},
    show: {
      transition: {
        staggerChildren: reduced ? 0 : step,
        delayChildren: delay,
      },
    },
  };

  return (
    <motion.div
      data-motion-stagger=""
      className={className}
      variants={variants}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, margin: '-12% 0px' }}
    >
      {children}
    </motion.div>
  );
}

/** 子项与 Reveal 同源：显影（模糊 + 对比度），不是位移飞入。 */
export function StaggerItem({ children, className, y = 10 }: StaggerItemProps): ReactNode {
  const reduced = useReducedMotion() === true;
  const variants: Variants = reduced
    ? {
        hidden: { opacity: 0 },
        show: { opacity: 1 },
      }
    : {
        hidden: { opacity: 0, y, filter: 'blur(5px) contrast(0.9)' },
        show: {
          opacity: 1,
          y: 0,
          filter: 'blur(0px) contrast(1)',
          transition: { duration: DURATION, ease: EASE },
        },
      };

  return (
    <motion.div className={className} variants={variants}>
      {children}
    </motion.div>
  );
}
