'use server';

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
 * ⚠️ 这里**故意不调用 `revalidatePath`**（2026-12-14 修 E-6「空炮」）：
 *
 * 这些 action 写的是 SQLite 的 `contents` 表，而前台 /research、/figures、/milestones、/news
 * 读的是 `content/` 下的 JSON 与 MDX 文件（见 `lib/content/loader.ts`）：
 * 两条数据源之间没有任何桥接——**重新构建也不会**把 DB 行变成前台内容。
 *
 * 所以原先那几行 `revalidatePath('/research' | '/figures' | ...)` 的唯一效果是
 * 「把仍然读磁盘的页面重渲一次」，对外一个字都不会变；而它的存在会让人坚信
 * 「是缓存没生效」，然后把排查引向 CDN / 缓存头这条死胡同。
 *
 * `/admin/content` 自己也是 `force-dynamic` 且直读 DB（没有可失效的路由缓存），
 * 其客户端在 action 之后会 `router.refresh()`，所以后台列表也不需要 revalidatePath。
 *
 * 将来若真的把前台内容源切换到 DB，必须连同这里的 revalidatePath / revalidateTag 一起加回来，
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
