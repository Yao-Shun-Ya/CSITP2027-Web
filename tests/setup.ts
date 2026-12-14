// tests/setup.ts —— 组件测试的 DOM 环境补齐（每个测试文件都隐式依赖本文件）。
//
// 只补 jsdom 没实现、而组件真实会调用的浏览器 API：IntersectionObserver / ResizeObserver /
// matchMedia / scrollTo。这些 polyfill 不改变组件行为，只让 motion/react 能挂载；
// 组件的业务逻辑一律走真实实现，断言的是真实渲染出来的 DOM 契约。

import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

class NoopIntersectionObserver {
  readonly root: Element | null = null;
  readonly rootMargin = '0px';
  readonly thresholds: readonly number[] = [];

  observe(): void {
    // 不回调：测试不依赖「进入视口」的时序，组件在没有 intersection 时也必须渲染出终值。
  }

  unobserve(): void {}

  disconnect(): void {}

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

class NoopResizeObserver {
  observe(): void {}

  unobserve(): void {}

  disconnect(): void {}
}

/** 默认 prefers-reduced-motion: no-preference + 浅色；测试若要别的取值自行 stub。 */
function createMediaQueryList(query: string): MediaQueryList {
  return {
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  } as unknown as MediaQueryList;
}

globalThis.IntersectionObserver = NoopIntersectionObserver as unknown as typeof IntersectionObserver;
globalThis.ResizeObserver = NoopResizeObserver as unknown as typeof ResizeObserver;

if (typeof window !== 'undefined') {
  window.matchMedia = (query: string): MediaQueryList => createMediaQueryList(query);
  window.scrollTo = (): void => {};
}

afterEach(() => {
  cleanup();
});
