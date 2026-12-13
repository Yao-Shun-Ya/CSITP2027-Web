import type {
  CONTENT_KINDS,
  CONTENT_LANGS,
  CONTENT_STATUSES,
  EVENT_TYPES,
  GUESTBOOK_STATUSES,
  REACTION_EMOJIS,
  REACTION_TARGET_TYPES,
} from './constants';

export type ContentKind = (typeof CONTENT_KINDS)[number];
export type ContentStatus = (typeof CONTENT_STATUSES)[number];
export type ContentLang = (typeof CONTENT_LANGS)[number];
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];
export type ReactionTargetType = (typeof REACTION_TARGET_TYPES)[number];
export type EventType = (typeof EVENT_TYPES)[number];
export type GuestbookStatus = (typeof GUESTBOOK_STATUSES)[number];
export type DeviceKind = 'mobile' | 'tablet' | 'desktop';

export interface Content {
  id: number;
  kind: ContentKind;
  slug: string;
  lang: ContentLang;
  title: string;
  summary: string | null;
  bodyMd: string | null;
  payload: string;
  status: ContentStatus;
  version: number;
  publishedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface ContentRevision {
  id: number;
  contentId: number;
  version: number;
  snapshot: string;
  author: string | null;
  note: string | null;
  createdAt: number;
}

export interface MediaAsset {
  id: number;
  contentId: number | null;
  path: string;
  mime: string;
  bytes: number;
  sha256: string | null;
  caption: string | null;
  createdAt: number;
}

export interface GuestbookEntry {
  id: number;
  displayName: string;
  affiliation: string | null;
  message: string;
  ipHash: string;
  status: GuestbookStatus;
  isRead: boolean;
  createdAt: number;
  approvedAt: number | null;
}

/** 列表里附带的表情总数，供"最热"排序展示。 */
export interface GuestbookListItem extends GuestbookEntry {
  reactionCount: number;
}

export type ReactionSummary = Record<ReactionEmoji, number>;

export interface DailyStat {
  day: string;
  path: string;
  type: EventType;
  views: number;
  uniques: number;
}

export interface AnalyticsEvent {
  id: number;
  type: EventType;
  path: string;
  referrer: string | null;
  country: string | null;
  region: string | null;
  device: string | null;
  ipHash: string;
  target: string | null;
  createdAt: number;
}

export interface PresenceSession {
  sessionId: string;
  path: string;
  country: string | null;
  lastSeen: number;
}

export interface AuditLogEntry {
  id: number;
  actor: string;
  action: string;
  target: string | null;
  detail: string | null;
  createdAt: number;
}

export interface AnalyticsOverview {
  totals: {
    pageviews: number;
    uniques: number;
    downloads: number;
    verifies: number;
  };
  series: {
    day: string;
    pageviews: number;
    uniques: number;
    downloads: number;
  }[];
  topPaths: { path: string; views: number }[];
  topReferrers: { referrer: string; count: number }[];
  countries: { country: string; count: number }[];
  devices: { device: string; count: number }[];
}

export interface ContentHeatItem {
  path: string;
  views: number;
  uniques: number;
}

export interface RequestMeta {
  ip: string;
  ipHash: string;
  country: string | null;
  region: string | null;
  device: DeviceKind | null;
  referrer: string | null;
}
