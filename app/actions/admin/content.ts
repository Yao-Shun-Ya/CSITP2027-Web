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

const KIND_PATHS: Record<ContentKind, string[]> = {
  paper: ['/admin/content', '/research'],
  figure: ['/admin/content', '/figures'],
  milestone: ['/admin/content', '/milestones'],
  news: ['/admin/content', '/news'],
};

function revalidate(kind: ContentKind): void {
  for (const path of KIND_PATHS[kind]) {
    revalidatePath(path);
  }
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

    revalidate(result.data.kind);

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

    revalidate(result.data.kind);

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

    revalidate(result.data.kind);

    return ok({ version: result.data.version });
  } catch {
    return err('INTERNAL', '回溯失败，请稍后重试');
  }
}
