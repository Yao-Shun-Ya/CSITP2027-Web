'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { getRequestMeta } from '@/lib/server/request';
import { getReactionSummary } from '@/lib/server/repositories/guestbook';
import { toggle } from '@/lib/server/services/reaction-service';
import { REACTION_EMOJIS, REACTION_TARGET_TYPES } from '@/lib/shared/constants';
import { err, ok, type Result } from '@/lib/shared/result';
import type { ReactionEmoji, ReactionSummary, ReactionTargetType } from '@/lib/shared/types';

export interface ToggleReactionInput {
  targetType: ReactionTargetType;
  targetId: number;
  emoji: ReactionEmoji;
}

const REVALIDATE_PATH: Record<ReactionTargetType, string> = {
  guestbook: '/guestbook',
  figure: '/figures',
  news: '/news',
};

export async function toggleReaction(
  input: ToggleReactionInput,
): Promise<Result<{ added: boolean; counts: ReactionSummary }>> {
  if (!REACTION_TARGET_TYPES.includes(input.targetType) || !REACTION_EMOJIS.includes(input.emoji)) {
    return err('VALIDATION', '表态参数不合法');
  }

  try {
    const meta = getRequestMeta(await headers());
    const result = toggle(input, meta);

    if (!result.ok) {
      return result;
    }

    const summary = getReactionSummary(input.targetType, [input.targetId])[input.targetId];

    revalidatePath(REVALIDATE_PATH[input.targetType]);

    return ok({
      added: result.data.added,
      counts: summary ?? { like: 0, insight: 0, repro: 0, question: 0 },
    });
  } catch {
    return err('INTERNAL', '操作失败，请稍后重试');
  }
}
