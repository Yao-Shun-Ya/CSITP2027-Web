'use server';

import { requireAdminRequest } from '@/lib/server/admin-guard';
import { getDb } from '@/lib/server/db';
import { deleteGuestbook, markGuestbookRead, moderateGuestbook } from '@/lib/server/repositories/guestbook';
import { err, ok, type Result } from '@/lib/shared/result';
import type { GuestbookStatus } from '@/lib/shared/types';

/**
 * 后台留言审核 action。
 *
 * 这里同样**不需要 `revalidatePath`**（2026-12-14 修 E-6 同一笔账）：
 * `/admin/feedback` 与 `/guestbook` 都是 `force-dynamic` 且直接读 SQLite
 * （见两个 page.tsx 的 `export const dynamic`），没有「路由缓存」可以失效；
 * 调用方 FeedbackModerator 在 action 完成后本来就会 `router.refresh()`。
 *
 * 原先那几行 `revalidatePath('/admin/feedback')` / `revalidatePath('/guestbook')`
 * 对任何人都不会带来新的数据，只会让人误以为这里存在需要清掉的缓存。
 * 数据源是同一个 DB，这里不存在 E-6 那种「写 A 读 B」的断层，
 * 所以删除调用不会改变任何可见行为。
 */
const MAX_BULK_IDS = 200;

export async function moderateGuestbookAction(input: {
  id: number;
  status: GuestbookStatus;
}): Promise<Result<{ ok: true }>> {
  const guard = await requireAdminRequest();
  if (!guard.ok) {
    return guard;
  }

  try {
    moderateGuestbook(input.id, input.status, getDb());

    return ok({ ok: true });
  } catch {
    return err('INTERNAL', '审核失败，请稍后重试');
  }
}

export async function markGuestbookReadAction(input: {
  id: number;
  isRead: boolean;
}): Promise<Result<{ ok: true }>> {
  const guard = await requireAdminRequest();
  if (!guard.ok) {
    return guard;
  }

  try {
    markGuestbookRead(input.id, input.isRead, getDb());

    return ok({ ok: true });
  } catch {
    return err('INTERNAL', '标记失败，请稍后重试');
  }
}

export async function deleteGuestbookAction(input: { id: number }): Promise<Result<{ ok: true }>> {
  const guard = await requireAdminRequest();
  if (!guard.ok) {
    return guard;
  }

  try {
    deleteGuestbook(input.id, getDb());

    return ok({ ok: true });
  } catch {
    return err('INTERNAL', '删除失败，请稍后重试');
  }
}

export async function bulkModerateAction(input: {
  ids: number[];
  status: GuestbookStatus;
}): Promise<Result<{ updated: number }>> {
  const guard = await requireAdminRequest();
  if (!guard.ok) {
    return guard;
  }

  if (input.ids.length > MAX_BULK_IDS) {
    return err('VALIDATION', `一次最多处理 ${MAX_BULK_IDS} 条`);
  }

  try {
    const database = getDb();
    let updated = 0;

    for (const id of input.ids) {
      if (moderateGuestbook(id, input.status, database)) {
        updated += 1;
      }
    }

    return ok({ updated });
  } catch {
    return err('INTERNAL', '批量审核失败，请稍后重试');
  }
}
