'use server';

import { revalidatePath } from 'next/cache';
import { requireAdminRequest } from '@/lib/server/admin-guard';
import {
  archiveContent,
  publishContent,
  restoreContentVersion,
  saveDraft,
} from '@/lib/server/services/content-service';
import { getDb } from '@/lib/server/db';
import { err, ok, type Result } from '@/lib/shared/result';
import type { Content, ContentKind, ContentLang, ContentStatus } from '@/lib/shared/types';

/**
 * 后台内容管理 action。
 *
 * ⚠️ 对**前台**路由仍然**故意不调用 `revalidatePath`**（2026-12-14 修 E-6「空炮」）：
 *
 * 这些 action 写的是 SQLite 的 `contents` 表，而前台 /research、/figures、/milestones、/news
 * 读的是 `content/` 下的 JSON 与 MDX 文件（见 `lib/content/loader.ts`）：
 * 两条数据源之间没有任何桥接——**重新构建也不会**把 DB 行变成前台内容。
 * 原先那几行 `revalidatePath('/research' | '/figures' | ...)` 只会把仍然读磁盘的页面重渲一次，
 * 对外一个字都不会变，还会让人误以为「是缓存没生效」而把排查引向 CDN / 缓存头。
 *
 * `/admin/content` 是唯一的例外：它是后台内部页面、直接读 DB，`revalidatePath('/admin/content')`
 * 有效且只影响这个 DB 页面；`saveContentAction` 保存草稿/修改后调用它，客户端再 `router.refresh()`
 * 让新建或改过的记录立刻出现在清单里。状态切换与回滚本来就走 `router.refresh()`，同样不触碰前台。
 *
 * 将来若真的把前台内容源切换到 DB，必须连同前台路由的 revalidatePath / revalidateTag 一起加回来，
 * 否则那时才会出现真正的「发布了但前台不更新」。
 */
export interface ContentInput {
  kind: ContentKind;
  slug: string;
  lang?: ContentLang;
  title: string;
  summary?: string | null;
  bodyMd?: string | null;
  payload?: string;
  author?: string | null;
  note?: string | null;
}

export async function saveContentAction(input: ContentInput): Promise<Result<{ id: number; version: number }>> {
  const guard = await requireAdminRequest();
  if (!guard.ok) {
    return guard;
  }

  try {
    const result = saveDraft(input, getDb());
    if (!result.ok) {
      return result;
    }

    // 只失效后台这个 DB 页面（见文件头说明）；前台文件驱动，不能也不该在这里失效。
    revalidatePath('/admin/content');

    return ok({ id: result.data.id, version: result.data.version });
  } catch {
    return err('INTERNAL', '保存失败，请稍后重试');
  }
}

export async function setContentStatusAction(input: {
  id: number;
  status: ContentStatus;
}): Promise<Result<Content>> {
  const guard = await requireAdminRequest();
  if (!guard.ok) {
    return guard;
  }

  try {
    const database = getDb();
    const result = input.status === 'published' ? publishContent(input.id, database) : archiveContent(input.id, database);
    if (!result.ok) {
      return result;
    }

    return result;
  } catch {
    return err('INTERNAL', '状态切换失败，请稍后重试');
  }
}

export async function restoreRevisionAction(input: {
  contentId: number;
  version: number;
}): Promise<Result<{ version: number }>> {
  const guard = await requireAdminRequest();
  if (!guard.ok) {
    return guard;
  }

  try {
    const result = restoreContentVersion(input.contentId, input.version, getDb());
    if (!result.ok) {
      return result;
    }

    return ok({ version: result.data.version });
  } catch {
    return err('INTERNAL', '回溯失败，请稍后重试');
  }
}
