'use client';

// 动效基础设施的唯一入口：统一的降级开关 + 全站资源预算。
// 预算用 ref 计数而不是 state：申请与释放都发生在 effect / 回调里，
// 若改成 state，每一次 Canvas 挂载都会让整棵组件树重渲染。
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useReducedMotion } from 'motion/react';

export type MotionBudgetKind = 'canvas' | 'webgl';

export interface MotionBudget {
  canvas: number;
  webgl: number;
}

/**
 * 释放函数。`granted` 为 false 表示预算已满，调用方必须降级为静态渲染；
 * 之所以把标记挂在函数上而不是返回 null，是为了让调用方既能安全调用，
 * 又能判断自己是否真的拿到了预算。
 */
export interface MotionRelease {
  (): void;
  readonly granted: boolean;
}

export interface MotionContextValue {
  reduced: boolean;
  budget: MotionBudget;
  acquire: (kind: MotionBudgetKind) => MotionRelease;
}

/** 同时最多 1 个 Canvas + 1 个 WebGL：再多就开始掉帧，科研站不值得。 */
export const MOTION_BUDGET: MotionBudget = { canvas: 1, webgl: 1 };

const grantedNoop = (): void => {};
const GRANTED_RELEASE: MotionRelease = Object.assign(grantedNoop, { granted: true });

const deniedNoop = (): void => {};
const DENIED_RELEASE: MotionRelease = Object.assign(deniedNoop, { granted: false });

/**
 * 缺少 Provider 时的兜底：不做预算限制，避免整页因为少包一层 Provider 而崩溃。
 * 预算只在 Provider 存在时才是硬约束。
 */
const FALLBACK_CONTEXT: MotionContextValue = {
  reduced: false,
  budget: MOTION_BUDGET,
  acquire: () => GRANTED_RELEASE,
};

const MotionContext = createContext<MotionContextValue>(FALLBACK_CONTEXT);

export interface MotionProviderProps {
  children: ReactNode;
}

export function MotionProvider({ children }: MotionProviderProps): ReactNode {
  const reduced = useReducedMotion() === true;
  const counts = useRef<Record<MotionBudgetKind, number>>({ canvas: 0, webgl: 0 });

  const acquire = useCallback((kind: MotionBudgetKind): MotionRelease => {
    const current = counts.current[kind];
    if (current >= MOTION_BUDGET[kind]) {
      return DENIED_RELEASE;
    }

    counts.current[kind] = current + 1;
    let released = false;

    const release = (): void => {
      if (released) {
        return;
      }
      released = true;
      counts.current[kind] = Math.max(0, counts.current[kind] - 1);
    };

    return Object.assign(release, { granted: true });
  }, []);

  const value = useMemo<MotionContextValue>(
    () => ({ reduced, budget: MOTION_BUDGET, acquire }),
    [reduced, acquire],
  );

  return <MotionContext.Provider value={value}>{children}</MotionContext.Provider>;
}
MotionProvider.displayName = 'MotionProvider';

export function useMotionBudget(): MotionContextValue {
  return useContext(MotionContext);
}

const LOW_POWER_CORES = 4;
const LOW_POWER_MEMORY = 4;

function subscribeToNothing(): () => void {
  return () => {};
}

function getLowPowerSnapshot(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : LOW_POWER_CORES + 1;
  const memory = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : LOW_POWER_MEMORY + 1;

  return cores <= LOW_POWER_CORES || memory <= LOW_POWER_MEMORY;
}

function getLowPowerServerSnapshot(): boolean {
  return false;
}

/**
 * 低算力设备判定。用 useSyncExternalStore 而不是 useState + effect：
 * 服务端快照固定为 false，客户端水合后再读到真实值，既不产生 hydration mismatch，
 * 也不需要在 effect 里同步 setState。
 */
export function useIsLowPower(): boolean {
  return useSyncExternalStore(subscribeToNothing, getLowPowerSnapshot, getLowPowerServerSnapshot);
}
