'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { CountUp } from '@/components/motion/CountUp';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BarCompare } from '@/components/viz/BarCompare';

const PRESENCE_STORAGE_KEY = 'csitp-presence-id';
const HEARTBEAT_MS = 30_000;
/** 断线后的自动重试间隔：与文案里的「5 秒后自动重试」共用同一个常量。 */
const RETRY_DELAY_MS = 5_000;
/** 服务端约每 3 秒推一帧；超过这个窗口没收到就认为数据已停更，不再把旧数字当实时。 */
const STALE_AFTER_MS = 12_000;
const CLOCK_TICK_MS = 1000;
const DISPLAY_TIME_ZONE = 'Asia/Shanghai';

export interface PresenceSnapshot {
  online: number;
  pages: { path: string; count: number }[];
  recent: { path: string; country: string | null; agoSeconds: number }[];
}

export interface PresenceStreamLabels {
  /** 卡片标题，例如「实时状态」。 */
  statusTitle: string;
  online: string;
  events: string;
  connecting: string;
  connected: string;
  disconnected: string;
  stale: string;
  empty: string;
  source: string;
  liveSource: string;
  retryAction: string;
  /** 形如 `连接会在 {seconds} 秒后自动重试，也可以立即重试。` */
  reconnectHint: string;
  waitingFrame: string;
  noRealtime: string;
  /** 形如 `断开前最后记录`。 */
  lastKnown: string;
  /** 形如 `最后推送`。 */
  lastPush: string;
  /** 形如 `今日页面浏览`。 */
  todayPageviews: string;
  /** 形如 `最近活跃会话`。 */
  activeSessions: string;
  eventsHint: string;
  pagesAria: string;
}

export interface PresenceStreamProps {
  labels: PresenceStreamLabels;
  /**
   * 最近 24 小时的页面浏览数（服务端读取，不来自 SSE）。
   * null 表示数据库不可用——显示「—」，不拿 0 冒充。
   */
  todayPageviews: number | null;
}

type Connection = 'connecting' | 'connected' | 'disconnected';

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

/** 固定时区格式化：服务端与浏览器时区不同也不会抖。 */
function formatClock(timestamp: number): string {
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: DISPLAY_TIME_ZONE,
  }).format(new Date(timestamp));
}

function fill(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce(
    (text, [key, value]) => text.replace(`{${key}}`, String(value)),
    template,
  );
}

/**
 * 实时在线面板（SSE）。
 *
 * 这一块的失败模式不是"报错"，而是"静默停住"——数字停在那里，没人知道流已经断了。
 * 所以状态必须**看得见**：
 * - 连接中 / 已连接但在收数据 / 已连接但停更（超过窗口没新帧）/ 已断开，四态各有不同文案；
 * - 断开时给出自动重试倒计时与一个明确的「立即重试」按钮；
 * - 没有可信数据时显示「—」而不是 0，0 是一个会骗人的数字。
 */
export function PresenceStream({ labels, todayPageviews }: PresenceStreamProps): ReactNode {
  const pathname = usePathname();
  const [snapshot, setSnapshot] = useState<PresenceSnapshot | null>(null);
  const [connection, setConnection] = useState<Connection>('connecting');
  const [lastEventAt, setLastEventAt] = useState<number | null>(null);
  const [clock, setClock] = useState<number | null>(null);
  const retryRef = useRef<number | null>(null);
  const [retryToken, setRetryToken] = useState(0);

  const sendHeartbeat = useCallback((path: string): void => {
    const body = JSON.stringify({ sessionId: readSessionId(), path });

    void fetch('/api/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {
      // 心跳失败不影响浏览：下一次心跳会补上。
    });
  }, []);

  useEffect(() => {
    sendHeartbeat(pathname);

    const timer = window.setInterval(() => {
      sendHeartbeat(window.location.pathname);
    }, HEARTBEAT_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [pathname, sendHeartbeat]);

  // 只负责让相对时间与"是否停更"每秒重新算一次；不在 effect 体里同步 setState。
  useEffect(() => {
    const timer = window.setInterval(() => {
      setClock(Date.now());
    }, CLOCK_TICK_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const source = new EventSource('/api/presence');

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
        setLastEventAt(Date.now());
      } catch {
        // 单条消息解析失败时保留上一帧，不让整个面板闪断。
      }
    };

    source.onerror = () => {
      if (!active) {
        return;
      }
      source.close();
      setConnection('disconnected');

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
      if (retryRef.current !== null) {
        window.clearTimeout(retryRef.current);
        retryRef.current = null;
      }
    };
  }, [retryToken]);

  const retryNow = useCallback((): void => {
    if (retryRef.current !== null) {
      window.clearTimeout(retryRef.current);
      retryRef.current = null;
    }
    setConnection('connecting');
    setRetryToken((value) => value + 1);
  }, []);

  const fresh =
    connection === 'connected' &&
    lastEventAt !== null &&
    (clock === null || clock - lastEventAt <= STALE_AFTER_MS);

  const stale = connection === 'connected' && !fresh;
  const live = fresh;

  const statusText = live
    ? labels.connected
    : connection === 'connecting'
      ? labels.connecting
      : stale
        ? labels.stale
        : labels.disconnected;

  const statusTone = live ? 'ok' : connection === 'disconnected' ? 'danger' : 'warn';

  const online = snapshot?.online ?? null;
  const pages = snapshot?.pages ?? [];
  const recent = snapshot?.recent ?? [];

  const lastPushText =
    lastEventAt === null ? null : `${labels.lastPush} ${formatClock(lastEventAt)}`;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>{labels.statusTitle}</CardTitle>
            <Badge variant={statusTone}>{statusText}</Badge>
          </div>
          <CardDescription>{labels.liveSource}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          {/* 状态播报：连接状态变化时读屏能听见，而不是只靠一个小圆点变色。
              「最后推送时间」不放进 live region——它每几秒就会变，放进去会把读屏刷爆。 */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
            <p role="status" aria-live="polite">
              {statusText}
            </p>
            {lastPushText === null ? null : (
              <span className="label-num text-fg-subtle">{lastPushText}</span>
            )}
          </div>

          <dl className="flex flex-wrap gap-x-8 gap-y-3">
            <div className="flex flex-col gap-1">
              <dt className="eyebrow text-fg-subtle">{labels.online}</dt>
              <dd className="label-num text-4xl leading-none font-bold text-fg">
                {live && online !== null ? <CountUp value={online} /> : '—'}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="eyebrow text-fg-subtle">{labels.todayPageviews}</dt>
              <dd className="label-num text-3xl leading-none font-bold text-fg">
                {todayPageviews === null ? '—' : <CountUp value={todayPageviews} />}
              </dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="eyebrow text-fg-subtle">{labels.activeSessions}</dt>
              <dd className="label-num text-3xl leading-none font-bold text-fg">
                {live ? <CountUp value={recent.length} /> : '—'}
              </dd>
            </div>
          </dl>

          {live ? null : (
            <p className="text-sm leading-relaxed text-fg-muted">
              {connection === 'connecting'
                ? labels.waitingFrame
                : stale
                  ? labels.noRealtime
                  : labels.disconnected}
            </p>
          )}

          {/* 断开前最后一帧：标注清楚，不算"实时"，但也不假装数据不存在。 */}
          {connection === 'disconnected' && online !== null ? (
            <p className="label-num text-fg-subtle">
              {labels.lastKnown} {online}
            </p>
          ) : null}

          {connection === 'disconnected' ? (
            <div className="flex flex-col gap-3 rounded-sm border border-line bg-surface-2 p-3">
              <p className="text-xs leading-relaxed text-fg-muted">
                {fill(labels.reconnectHint, { seconds: RETRY_DELAY_MS / 1000 })}
              </p>
              <div>
                <Button type="button" variant="secondary" size="sm" onClick={retryNow}>
                  {labels.retryAction}
                </Button>
              </div>
            </div>
          ) : null}

          {live && pages.length > 0 ? (
            <BarCompare
              data={pages.map((page) => ({ label: page.path, value: page.count, tone: 'brand' as const }))}
              ariaLabel={labels.pagesAria}
            />
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{labels.events}</CardTitle>
          <CardDescription>{labels.eventsHint}</CardDescription>
        </CardHeader>
        <CardContent>
          {live && recent.length > 0 ? (
            <ul className="flex flex-col divide-y divide-line">
              {recent.map((entry, index) => (
                <li
                  key={`${entry.path}-${String(index)}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <span className="font-mono text-sm text-fg">{entry.path}</span>
                  <span className="flex items-center gap-3">
                    {entry.country === null ? null : <Badge variant="mono">{entry.country}</Badge>}
                    <span className="label-num text-fg-subtle">{formatAgo(entry.agoSeconds)}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-fg-muted">{live ? labels.empty : labels.noRealtime}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
PresenceStream.displayName = 'PresenceStream';
