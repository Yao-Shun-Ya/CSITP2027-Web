export const SESSION_COOKIE = 'csitp_session';

/** 8 小时：够一次完整的后台操作，又不会让管理员会话长期挂在浏览器里。 */
export const SESSION_MAX_AGE = 60 * 60 * 8;

export const RATE_LIMITS = {
  guestbook: { limit: 5, windowMs: 10 * 60 * 1000 },
  reaction: { limit: 30, windowMs: 60 * 1000 },
  track: { limit: 60, windowMs: 60 * 1000 },
  login: { limit: 5, windowMs: 15 * 60 * 1000 },
} as const;

export const SSE_MAX_CONNECTIONS = 50;
export const SSE_HEARTBEAT_MS = 30_000;

export const GUESTBOOK_NAME_MAX = 40;
export const GUESTBOOK_AFFILIATION_MAX = 80;
export const GUESTBOOK_MESSAGE_MAX = 1200;

export const CONTENT_TITLE_MAX = 200;
export const CONTENT_SLUG_MAX = 80;
export const CONTENT_SUMMARY_MAX = 500;
export const CONTENT_PATH_MAX = 200;

export const PRESENCE_ACTIVE_WINDOW_MS = 90_000;
export const DEFAULT_EVENT_RETENTION_DAYS = 90;
export const DEFAULT_BACKUP_KEEP_DAYS = 14;

export const REACTION_EMOJIS = ['like', 'insight', 'repro', 'question'] as const;
export const REACTION_TARGET_TYPES = ['guestbook', 'figure', 'news'] as const;
export const CONTENT_KINDS = ['paper', 'figure', 'milestone', 'news'] as const;
export const CONTENT_STATUSES = ['draft', 'published', 'archived'] as const;
export const CONTENT_LANGS = ['zh', 'en'] as const;
export const EVENT_TYPES = ['pageview', 'download', 'verify', 'outbound'] as const;
export const GUESTBOOK_STATUSES = ['pending', 'approved', 'rejected', 'spam'] as const;

/** 埋点允许的路径前缀：只统计公开页面，避免把后台与登录页写进分析数据。 */
export const TRACKABLE_PATH_PREFIXES = [
  '/',
  '/research',
  '/reversals',
  '/figures',
  '/artifacts',
  '/verify',
  '/pulse',
  '/milestones',
  '/team',
  '/news',
  '/guestbook',
  '/compliance',
] as const;

export function isContentKind(value: string): value is (typeof CONTENT_KINDS)[number] {
  return (CONTENT_KINDS as readonly string[]).includes(value);
}

export function isContentStatus(value: string): value is (typeof CONTENT_STATUSES)[number] {
  return (CONTENT_STATUSES as readonly string[]).includes(value);
}

export function isReactionEmoji(value: string): value is (typeof REACTION_EMOJIS)[number] {
  return (REACTION_EMOJIS as readonly string[]).includes(value);
}

export function isEventType(value: string): value is (typeof EVENT_TYPES)[number] {
  return (EVENT_TYPES as readonly string[]).includes(value);
}
