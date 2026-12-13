import type Database from 'better-sqlite3';
import { z } from 'zod';
import { RATE_LIMITS, REACTION_EMOJIS, REACTION_TARGET_TYPES } from '../../shared/constants';
import { err, ok, type Result } from '../../shared/result';
import type { RequestMeta } from '../../shared/types';
import { getDb } from '../db';
import { checkRateLimit } from '../rate-limit';
import { toggleReaction } from '../repositories/guestbook';

const toggleSchema = z.object({
  targetType: z.enum(REACTION_TARGET_TYPES),
  targetId: z.coerce.number().int().positive(),
  emoji: z.enum(REACTION_EMOJIS),
});

export function toggle(
  input: unknown,
  meta: RequestMeta,
  database: Database.Database = getDb(),
): Result<{ added: boolean }> {
  const parsed = toggleSchema.safeParse(input);
  if (!parsed.success) {
    return err('VALIDATION', parsed.error.issues[0]?.message ?? '表态参数不合法');
  }

  const limit = checkRateLimit(
    `reaction:${meta.ipHash}`,
    RATE_LIMITS.reaction.limit,
    RATE_LIMITS.reaction.windowMs,
  );
  if (!limit.allowed) {
    return err('RATE_LIMITED', `操作过于频繁，请 ${limit.retryAfterSeconds} 秒后再试`);
  }

  return ok(
    toggleReaction(
      {
        targetType: parsed.data.targetType,
        targetId: parsed.data.targetId,
        emoji: parsed.data.emoji,
        ipHash: meta.ipHash,
      },
      database,
    ),
  );
}
