import type Database from 'better-sqlite3';
import { z } from 'zod';
import {
  CONTENT_PATH_MAX,
  EVENT_TYPES,
  RATE_LIMITS,
  TRACKABLE_PATH_PREFIXES,
} from '../../shared/constants';
import { err, ok, type Result } from '../../shared/result';
import type { AnalyticsEvent, RequestMeta } from '../../shared/types';
import { getDb } from '../db';
import { checkRateLimit } from '../rate-limit';
import { recordEvent } from '../repositories/analytics';

const trackSchema = z.object({
  type: z.enum(EVENT_TYPES),
  path: z.string().trim().min(1).max(CONTENT_PATH_MAX),
  target: z.string().trim().max(CONTENT_PATH_MAX).nullish(),
});

/** 根路径只匹配 `/` 本身，其余前缀按整段匹配，避免 `/newsletter` 之类被 `/news` 放行。 */
export function isTrackablePath(path: string): boolean {
  if (!path.startsWith('/')) {
    return false;
  }
  if (path === '/') {
    return true;
  }

  return TRACKABLE_PATH_PREFIXES.some(
    (prefix) => prefix !== '/' && (path === prefix || path.startsWith(`${prefix}/`)),
  );
}

export function track(
  input: unknown,
  meta: RequestMeta,
  database: Database.Database = getDb(),
): Result<AnalyticsEvent> {
  const parsed = trackSchema.safeParse(input);
  if (!parsed.success) {
    return err('VALIDATION', parsed.error.issues[0]?.message ?? '埋点参数不合法');
  }

  const { type, path, target } = parsed.data;
  if (!isTrackablePath(path)) {
    return err('VALIDATION', '该路径不在统计范围内');
  }

  const limit = checkRateLimit(
    `track:${meta.ipHash}`,
    RATE_LIMITS.track.limit,
    RATE_LIMITS.track.windowMs,
  );
  if (!limit.allowed) {
    return err('RATE_LIMITED', `上报过于频繁，请 ${limit.retryAfterSeconds} 秒后再试`);
  }

  return ok(
    recordEvent(
      {
        type,
        path,
        referrer: meta.referrer,
        country: meta.country,
        region: meta.region,
        device: meta.device,
        ipHash: meta.ipHash,
        target: target ?? null,
      },
      database,
    ),
  );
}
