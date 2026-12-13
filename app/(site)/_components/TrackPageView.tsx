'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';

/**
 * 页面访问埋点。
 *
 * 用 ref 去重：React 严格模式下 effect 会跑两次，
 * 不去重会把开发环境的访问量翻倍灌进统计。
 */
export function TrackPageView(): ReactNode {
  const pathname = usePathname();
  const reported = useRef<string | null>(null);

  useEffect(() => {
    if (reported.current === pathname) {
      return;
    }
    reported.current = pathname;

    const payload = JSON.stringify({
      type: 'pageview',
      path: pathname,
      referrer: document.referrer.length > 0 ? document.referrer : null,
    });

    if (typeof navigator.sendBeacon === 'function') {
      const sent = navigator.sendBeacon('/api/track', new Blob([payload], { type: 'application/json' }));
      if (sent) {
        return;
      }
    }

    void fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {
      // 埋点失败不影响浏览。
    });
  }, [pathname]);

  return null;
}
TrackPageView.displayName = 'TrackPageView';
