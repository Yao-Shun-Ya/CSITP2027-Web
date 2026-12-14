'use client';

import { useState, useSyncExternalStore, type ReactNode } from 'react';
import Image, { type ImageProps } from 'next/image';
import { cn } from '@/components/ui/cn';

/**
 * 会跟着主题换图版的图。
 *
 * 为什么需要它：论文插图是**白底** PNG。站点的暗色主题下，
 * 白底图就是一块发光的白纸——把它整体压暗（brightness）只是变灰，仍然刺眼。
 * 所以每张图都预生成了暗色版（`*_dark.webp`：在 LAB 空间只重映射亮度，
 * 保住色相与饱和），这个组件负责在两种版之间切换。
 *
 * 三个实现细节：
 * 1. 用 `useSyncExternalStore` 读 `<html class="dark">`：`getServerSnapshot` 恒返回 false，
 *    所以 SSR 与首次水合都渲染亮色版（不会 hydration mismatch），水合后立刻切到真实主题。
 * 2. 切换 `src` 时先把图片淡出到 0，`onLoad` 后再淡入。父容器本身是 `bg-surface-2`
 *    （跟随主题），所以暗色用户看到的是「深色底 → 图淡入」，而不是「白纸闪一下」。
 * 3. `darkSrc` 缺省时永远用 `src`，行为与直接用 `next/image` 完全一致。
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
 * 生成脚本见 `scripts/build-dark-figures.py`（LAB 空间只重映射亮度，保住色相）。
 * 约定成函数是为了「加一张新图」时不必在每个调用点重复拼字符串——
 * 忘了拼就会静默退回亮色版，在暗色下变成一块白纸，很难在评审时发现。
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

  // 换 src 时重置加载态：先淡出，加载完再淡入，避免「白纸闪一下」。
  //
  // 这里不需要 effect 去「同步」：`pending` 本身就是派生值——
  // `loadedSrc` 只在 onLoad 时被写成当时的 src，一旦 src 变了，
  // `loadedSrc !== activeSrc` 立刻为真，图片自动回到 opacity-0。
  // （早年用 effect 里 setState 同步会触发 react-hooks/set-state-in-effect，
  //  那本身就是「能不同步就别同步」的信号。）
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const pending = loadedSrc !== activeSrc;

  return (
    <Image
      {...rest}
      src={activeSrc}
      alt={alt}
      onLoad={() => {
        setLoadedSrc(activeSrc);
      }}
      className={cn(
        'transition-opacity duration-base ease-out',
        pending ? 'opacity-0' : 'opacity-100',
        className,
      )}
    />
  );
}
