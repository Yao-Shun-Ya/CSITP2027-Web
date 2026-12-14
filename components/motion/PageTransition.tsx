'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { motion, useReducedMotion } from 'motion/react';

export interface PageTransitionProps {
  children: ReactNode;
  className?: string;
}

const DURATION = 0.26;
const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/**
 * 主级动效 · 换片：全站唯一一次「主动画」，每页只播一次。
 * 新页像一张片子插上灯箱：亮度从 0.86 回到 1，同时极轻微地放大到位。
 *
 * 只做入场、不做退场：App Router 下 AnimatePresence 的 mode="wait" 会等退场动画结束才提交新的
 * RSC payload，退场一旦卡住（慢网络、Suspense 边界未解析）整页更新就被挂起。
 * 这里用 key={pathname} 让 React 在路由变化时重挂载子树，只播入场，零阻塞。
 *
 * ⚠️ 不透明度**必须是 1**（曾经写成 0）。原因有三，且都已被实测证实：
 * 1. 这段动效包住整个 <main>，SSR 输出会带 style="opacity:0"，
 *    于是「首帧 = 白屏」，LCP 必须等 JS 下载 + 水合 + 动画跑完 —— 与"文字层先绘"的目标相反；
 * 2. 禁 JS / JS 加载失败 / 水合报错时，整页永久不可见，没有任何降级；
 * 3. 用 IP 打开 dev 时 HMR 被跨域拦截 → 不水合 → 整页空白，很容易被误判成"网站坏了"。
 * 亮度与缩放已经足够表达"片子插上灯箱"，不需要靠透明度从零开始。
 */
export function PageTransition({ children, className }: PageTransitionProps): ReactNode {
  const pathname = usePathname();
  const reduced = useReducedMotion() === true;

  if (reduced) {
    // 降级：完全不动，直接交给浏览器排版。
    // data-motion-page 让 globals.css 的 reduced-motion 兜底也能清掉 SSR 写进来的
    // filter:brightness(0.86) / scale(0.996) 内联样式（motion 不会替我们移除它们）。
    return (
      <div data-motion-page="" className={className}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      key={pathname}
      data-motion-page=""
      className={className}
      initial={{ filter: 'brightness(0.86)', scale: 0.996 }}
      animate={{ filter: 'brightness(1)', scale: 1 }}
      transition={{ duration: DURATION, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}
PageTransition.displayName = 'PageTransition';
