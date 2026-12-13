'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useReducedMotion } from 'motion/react';

/**
 * 环境光舞台：全站的光感与呼吸感来源。
 *
 * 三层叠加：
 *   1. 灯箱光源 —— 三个大光斑缓慢呼吸/漂移（只动 transform 与 opacity，走合成层）
 *   2. 光标灯   —— 跟随指针的一盏灯，带弹簧滞后，像有人拿着灯在照
 *   3. 灯下网格 —— 网格只在光标附近显形，远离指针的地方看不到线
 *
 * 指针与滚动只写 CSS 变量，不进 React 状态；降级时全部静止。
 */
export function AmbientStage(): ReactNode {
  const reduced = useReducedMotion() === true;
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (root === null) {
      return;
    }

    const style = root.style;
    let rafId = 0;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.28;
    let currentX = targetX;
    let currentY = targetY;
    let targetScroll = 0;
    let currentScroll = 0;

    const flush = (): void => {
      rafId = 0;
      currentX += (targetX - currentX) * 0.1;
      currentY += (targetY - currentY) * 0.1;
      currentScroll += (targetScroll - currentScroll) * 0.08;

      style.setProperty('--lamp-x', `${currentX.toFixed(1)}px`);
      style.setProperty('--lamp-y', `${currentY.toFixed(1)}px`);
      style.setProperty('--scroll-shift', `${(currentScroll * 0.05).toFixed(1)}px`);

      const settled =
        Math.abs(targetX - currentX) < 0.4 &&
        Math.abs(targetY - currentY) < 0.4 &&
        Math.abs(targetScroll - currentScroll) < 0.4;

      if (!settled) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    const schedule = (): void => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(flush);
      }
    };

    const onPointerMove = (event: PointerEvent): void => {
      targetX = event.clientX;
      targetY = event.clientY;
      schedule();
    };

    const onScroll = (): void => {
      targetScroll = window.scrollY;
      schedule();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    schedule();

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [reduced]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      data-print-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div
        className="ambient-breathe absolute -top-32 left-[12%] size-[46rem] rounded-full"
        style={{
          backgroundImage: 'radial-gradient(circle, var(--ambient-1) 0%, transparent 68%)',
          transform: 'translate3d(0, var(--scroll-shift, 0px), 0)',
        }}
      />
      <div
        className="ambient-drift absolute top-[28%] -right-40 size-[40rem] rounded-full"
        style={{
          backgroundImage: 'radial-gradient(circle, var(--ambient-2) 0%, transparent 68%)',
        }}
      />
      <div
        className="ambient-breathe absolute -bottom-40 left-[34%] size-[44rem] rounded-full"
        style={{
          backgroundImage: 'radial-gradient(circle, var(--ambient-3) 0%, transparent 70%)',
          animationDelay: '-8s',
        }}
      />

      <div className="ambient-lamp absolute inset-0" />
      <div className="ambient-grid absolute inset-0" />
      <div className="grain absolute inset-0" />
    </div>
  );
}
AmbientStage.displayName = 'AmbientStage';
