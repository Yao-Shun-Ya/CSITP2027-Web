'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import Image, { type ImageProps } from 'next/image';
import { cn } from '@/components/ui/cn';

/**
 * 会跟着主题换图版的图。
 *
 * 为什么需要它：论文插图是**白底** PNG。站点的暗色主题下，白底图就是一块发光的白纸——
 * 把它整体压暗（brightness）只是变灰，仍然刺眼。所以每张图都预生成了暗色版
 * （`*_dark.webp`：在 LAB 空间只重映射亮度，保住色相与饱和），这个组件负责在两种版之间切换。
 *
 * ## 两个实现细节（都踩过坑）
 *
 * 1. `useSyncExternalStore` 读 `<html class="dark">`，`getServerSnapshot` 恒返回 false：
 *    SSR 与首次水合都渲染亮色版（不会 hydration mismatch），水合后立刻切到真实主题。
 *
 * 2. **不要用 `onLoad` 控制可见性**。第一版用 `useState(loadedSrc)` + `onLoad` 做淡入，
 *    结果图片命中 HTTP 缓存时 `<img>` 在 React 挂上 `onLoad` 之前就已经 complete，
 *    事件永不触发 → 图永久停在 `opacity: 0`（实测 15/15 张全不可见）。
 *    现在改成纯 CSS 入场动画 + `key={activeSrc}` 让切图时重放：
 *    不依赖任何事件，也不依赖图片加载时序。
 */
function subscribe(onChange: () => void): () => void {
  const root = document.documentElement;
  const observer = new MutationObserver(onChange);
  observer.observe(root, { attributes: true, attributeFilter: ['class'] });
  return () => {
    observer.disconnect();
  };
}

function getSnapshot(): boolean {
  return document.documentElement.classList.contains('dark');
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * 由亮色图路径推出暗色版路径：`fig01.png` → `fig01_dark.webp`。
 *
 * 约定：暗色版与亮色版同目录、同主名、`_dark` 后缀。
 * 生成脚本见 `scripts/build-dark-figures.py`。
 * 做成函数是为了「加一张新图」时不必在每个调用点重复拼字符串——
 * 忘了拼会静默退回亮色版，在暗色下变成一块白纸，很难在评审时发现。
 */
export function darkFigureSrc(src: string): string {
  return src.replace(/\.(png|jpe?g|webp)$/i, '_dark.webp');
}

export interface ThemedImageProps
  extends Omit<ImageProps, 'src' | 'onLoad' | 'className' | 'alt'> {
  /** 亮色版（现有 PNG）。 */
  src: string;
  /** 暗色版（`*_dark.webp`）。没有就只显示 `src`。 */
  darkSrc?: string;
  alt: string;
  className?: string;
}

export function ThemedImage({
  src,
  darkSrc,
  alt,
  className,
  ...rest
}: ThemedImageProps): ReactNode {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const activeSrc = isDark && darkSrc !== undefined ? darkSrc : src;

  return (
    <Image
      {...rest}
      // key 变化 → 元素重挂 → 入场动画重放，视觉上等价于「换了一张图」
      key={activeSrc}
      src={activeSrc}
      alt={alt}
      className={cn('plate-reveal', className)}
    />
  );
}
