import type Database from 'better-sqlite3';
import { z } from 'zod';
import {
  GUESTBOOK_AFFILIATION_MAX,
  GUESTBOOK_MESSAGE_MAX,
  GUESTBOOK_NAME_MAX,
  RATE_LIMITS,
} from '../../shared/constants';
import { err, ok, type Result } from '../../shared/result';
import type { GuestbookEntry, RequestMeta } from '../../shared/types';
import { getDb } from '../db';
import { checkRateLimit } from '../rate-limit';
import { createGuestbookEntry } from '../repositories/guestbook';

const submitSchema = z.object({
  displayName: z.string().trim().min(1).max(GUESTBOOK_NAME_MAX),
  affiliation: z.string().trim().max(GUESTBOOK_AFFILIATION_MAX).nullish(),
  message: z.string().trim().min(1).max(GUESTBOOK_MESSAGE_MAX),
  // 蜜罐：真实访客看不到这个字段，填了就是机器人。
  website: z.string().max(0).optional(),
});

export function submitEntry(
  input: unknown,
  meta: RequestMeta,
  database: Database.Database = getDb(),
): Result<GuestbookEntry> {
  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) {
    return err('VALIDATION', parsed.error.issues[0]?.message ?? '留言内容不合法');
  }

  const limit = checkRateLimit(
    `guestbook:${meta.ipHash}`,
    RATE_LIMITS.guestbook.limit,
    RATE_LIMITS.guestbook.windowMs,
  );
  if (!limit.allowed) {
    return err('RATE_LIMITED', `提交过于频繁，请 ${limit.retryAfterSeconds} 秒后再试`);
  }

  const entry = createGuestbookEntry(
    {
      displayName: parsed.data.displayName,
      affiliation: parsed.data.affiliation ?? null,
      message: parsed.data.message,
      ipHash: meta.ipHash,
    },
    database,
  );

  return ok(entry);
}
