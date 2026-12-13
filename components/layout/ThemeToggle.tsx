'use client';

import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/components/ui/cn';

export type ThemeChoice = 'light' | 'dark' | 'system';

export const THEME_STORAGE_KEY = 'csitp-theme';
export const THEME_COOKIE = 'csitp-theme';
/** 一年：主题偏好不值得每次都问。 */
const THEME_COOKIE_MAX_AGE = 31536000;
const DARK_QUERY = '(prefers-color-scheme: dark)';
const THEME_ORDER: readonly ThemeChoice[] = ['light', 'dark', 'system'];
const COOKIE_PATTERN = new RegExp(`(?:^|;\\s*)${THEME_COOKIE}=(light|dark|system)`);

const listeners = new Set<() => void>();

function readStoredTheme(): ThemeChoice {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored;
    }
  } catch {
    // 隐私模式下 localStorage 可能直接抛错，落到 cookie。
  }

  const matched = COOKIE_PATTERN.exec(document.cookie);
  const fromCookie = matched?.[1];

  return fromCookie === 'light' || fromCookie === 'dark' ? fromCookie : 'system';
}

function getThemeServerSnapshot(): ThemeChoice {
  return 'system';
}

function applyDomTheme(choice: ThemeChoice): void {
  const isDark = choice === 'dark' || (choice === 'system' && window.matchMedia(DARK_QUERY).matches);
  document.documentElement.classList.toggle('dark', isDark);
}

function persistTheme(choice: ThemeChoice): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // 存不了就只靠 cookie。
  }
  document.cookie = `${THEME_COOKIE}=${choice}; Path=/; Max-Age=${String(THEME_COOKIE_MAX_AGE)}; SameSite=Lax`;
}

/**
 * 用 useSyncExternalStore 读主题：服务端快照固定为 system，
 * 水合后 React 自己补一次渲染换成真实值，全程没有 hydration mismatch，
 * 也不需要在 effect 里 setState。
 */
function subscribeTheme(onChange: () => void): () => void {
  listeners.add(onChange);
  const media = window.matchMedia(DARK_QUERY);

  const onMediaChange = (): void => {
    if (readStoredTheme() === 'system') {
      applyDomTheme('system');
    }
    onChange();
  };
  media.addEventListener('change', onMediaChange);

  return () => {
    listeners.delete(onChange);
    media.removeEventListener('change', onMediaChange);
  };
}

export interface ThemeToggleProps {
  className?: string;
  label?: string;
}

export function ThemeToggle({ className, label = '切换主题' }: ThemeToggleProps): ReactNode {
  const theme = useSyncExternalStore(subscribeTheme, readStoredTheme, getThemeServerSnapshot);
  const reduced = useReducedMotion() === true;

  useEffect(() => {
    applyDomTheme(theme);
  }, [theme]);

  const handleCycle = (): void => {
    const index = THEME_ORDER.indexOf(theme);
    const next = THEME_ORDER[(index + 1) % THEME_ORDER.length] ?? 'system';
    persistTheme(next);
    applyDomTheme(next);
    listeners.forEach((listener) => {
      listener();
    });
  };

  return (
    <button
      type="button"
      onClick={handleCycle}
      aria-label={label}
      data-theme={theme}
      className={cn(
        'inline-flex size-9 items-center justify-center rounded-md border border-line bg-surface-2 text-fg-muted',
        'transition-colors duration-fast ease-out hover:bg-surface-3 hover:text-fg',
        'focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:outline-none',
        className,
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme}
          className="inline-flex"
          initial={reduced ? { opacity: 0 } : { opacity: 0, rotate: -90, scale: 0.6 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, rotate: 90, scale: 0.6 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
        >
          {theme === 'light' ? <Sun className="size-4" aria-hidden="true" /> : null}
          {theme === 'dark' ? <Moon className="size-4" aria-hidden="true" /> : null}
          {theme === 'system' ? <Monitor className="size-4" aria-hidden="true" /> : null}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
ThemeToggle.displayName = 'ThemeToggle';
