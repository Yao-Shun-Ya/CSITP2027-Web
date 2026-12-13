'use server';

import { revalidatePath } from 'next/cache';
import { requireAdminRequest } from '@/lib/server/admin-guard';
import { getDb } from '@/lib/server/db';
import { deleteGuestbook, markGuestbookRead, moderateGuestbook } from '@/lib/server/repositories/guestbook';
import { err, ok, type Result } from '@/lib/shared/result';
import type { GuestbookStatus } from '@/lib/shared/types';

const MAX_BULK_IDS = 200;

function revalidate(): void {
  revalidatePath('/admin/feedback');
  revalidatePath('/guestbook');
}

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
    revalidate();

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
    revalidatePath('/admin/feedback');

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
    revalidate();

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

    revalidate();

    return ok({ updated });
  } catch {
    return err('INTERNAL', '批量审核失败，请稍后重试');
  }
}
