'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { CountUp } from '@/components/motion/CountUp';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BarCompare } from '@/components/viz';

const PRESENCE_STORAGE_KEY = 'csitp-presence-id';
const HEARTBEAT_MS = 30_000;
const RETRY_DELAY_MS = 5_000;

export interface PresenceSnapshot {
  online: number;
  pages: { path: string; count: number }[];
  recent: { path: string; country: string | null; agoSeconds: number }[];
}

export interface PresenceStreamProps {
  labels: {
    online: string;
    events: string;
    connecting: string;
    connected: string;
    retry: string;
    empty: string;
    source: string;
    unavailable: string;
  };
}

type Connection = 'connecting' | 'connected' | 'unavailable';

function readSessionId(): string {
  const existing = window.sessionStorage.getItem(PRESENCE_STORAGE_KEY);
  if (existing !== null && existing.length > 0) {
    return existing;
  }

  const created = crypto.randomUUID();
  window.sessionStorage.setItem(PRESENCE_STORAGE_KEY, created);

  return created;
}

/** 相对时间：SSE 给的是秒数，展示时不需要精确到分钟以下。 */
function formatAgo(seconds: number): string {
  if (seconds < 60) {
    return `${String(seconds)}s`;
  }

  return `${String(Math.floor(seconds / 60))}m`;
}

export function PresenceStream({ labels }: PresenceStreamProps): ReactNode {
  const pathname = usePathname();
  const [snapshot, setSnapshot] = useState<PresenceSnapshot | null>(null);
  const [connection, setConnection] = useState<Connection>('connecting');
  const sourceRef = useRef<EventSource | null>(null);
  const retryRef = useRef<number | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const sendHeartbeat = useCallback(
    (path: string): void => {
      const body = JSON.stringify({ sessionId: readSessionId(), path });

      void fetch('/api/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => {
        // 心跳失败不影响浏览：下一次心跳会补上。
      });
    },
    [],
  );

  useEffect(() => {
    sendHeartbeat(pathname);

    const timer = window.setInterval(() => {
      sendHeartbeat(window.location.pathname);
    }, HEARTBEAT_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [pathname, sendHeartbeat]);

  useEffect(() => {
    let active = true;
    const source = new EventSource('/api/presence');
    sourceRef.current = source;

    source.onopen = () => {
      if (active) {
        setConnection('connected');
      }
    };

    source.onmessage = (event: MessageEvent<string>) => {
      if (!active) {
        return;
      }
      try {
        const parsed = JSON.parse(event.data) as PresenceSnapshot;
        setSnapshot(parsed);
        setConnection('connected');
      } catch {
        // 单条消息解析失败时保留上一帧，不让整个面板闪断。
      }
    };

    source.onerror = () => {
      if (!active) {
        return;
      }
      source.close();
      sourceRef.current = null;
      setConnection('unavailable');

      retryRef.current = window.setTimeout(() => {
        if (active) {
          setConnection('connecting');
          setRetryToken((value) => value + 1);
        }
      }, RETRY_DELAY_MS);
    };

    return () => {
      active = false;
      source.close();
      sourceRef.current = null;
      if (retryRef.current !== null) {
        window.clearTimeout(retryRef.current);
        retryRef.current = null;
      }
    };
  }, [retryToken]);

  const online = snapshot?.online ?? 0;
  const pages = snapshot?.pages ?? [];
  const recent = snapshot?.recent ?? [];

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>{labels.online}</CardTitle>
            <Badge variant={connection === 'connected' ? 'ok' : connection === 'connecting' ? 'warn' : 'danger'}>
              {connection === 'connected'
                ? labels.connected
                : connection === 'connecting'
                  ? labels.connecting
                  : labels.unavailable}
            </Badge>
          </div>
          <CardDescription>{labels.source}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <p aria-live="polite" className="font-serif text-4xl font-bold text-fg">
            <CountUp value={online} />
          </p>

          {connection === 'unavailable' ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-fg-muted">{labels.unavailable}</p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setConnection('connecting');
                  setRetryToken((value) => value + 1);
                }}
              >
                {labels.retry}
              </Button>
            </div>
          ) : null}

          {pages.length === 0 ? null : (
            <BarCompare
              data={pages.map((page) => ({ label: page.path, value: page.count, tone: 'brand' as const }))}
              ariaLabel="当前各页面在线人数"
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{labels.events}</CardTitle>
          <CardDescription>{labels.source}</CardDescription>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <p className="text-sm text-fg-muted">{labels.empty}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {recent.map((entry, index) => (
                <li
                  key={`${entry.path}-${String(index)}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <span className="font-mono text-sm text-fg">{entry.path}</span>
                  <span className="flex items-center gap-3">
                    {entry.country === null ? null : <Badge variant="mono">{entry.country}</Badge>}
                    <span className="font-mono text-xs text-fg-subtle tabular">{formatAgo(entry.agoSeconds)}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
PresenceStream.displayName = 'PresenceStream';
