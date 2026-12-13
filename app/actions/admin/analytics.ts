'use server';

import { requireAdminRequest } from '@/lib/server/admin-guard';
import { getDb } from '@/lib/server/db';
import { exportCsv, getOverview } from '@/lib/server/repositories/analytics';
import { err, ok, type Result } from '@/lib/shared/result';
import type { AnalyticsOverview } from '@/lib/shared/types';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 366;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseRange(from: string, to: string): Result<{ from: number; to: number }> {
  if (!DATE_PATTERN.test(from) || !DATE_PATTERN.test(to)) {
    return err('VALIDATION', '日期格式必须为 YYYY-MM-DD');
  }

  const fromMs = Date.parse(`${from}T00:00:00Z`);
  const toMs = Date.parse(`${to}T23:59:59.999Z`);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) {
    return err('VALIDATION', '日期无法解析');
  }
  if (toMs < fromMs) {
    return err('VALIDATION', '结束日期不能早于开始日期');
  }
  if (toMs - fromMs > MAX_RANGE_DAYS * DAY_MS) {
    return err('VALIDATION', `时间跨度不能超过 ${MAX_RANGE_DAYS} 天`);
  }

  return ok({ from: fromMs, to: toMs });
}

export async function getAnalyticsAction(input: {
  from: string;
  to: string;
}): Promise<Result<AnalyticsOverview>> {
  const guard = await requireAdminRequest();
  if (!guard.ok) {
    return guard;
  }

  const range = parseRange(input.from, input.to);
  if (!range.ok) {
    return range;
  }

  try {
    return ok(getOverview(range.data, getDb()));
  } catch {
    return err('INTERNAL', '统计读取失败，请稍后重试');
  }
}

export async function exportAnalyticsCsvAction(input: {
  from: string;
  to: string;
}): Promise<Result<{ csv: string; filename: string }>> {
  const guard = await requireAdminRequest();
  if (!guard.ok) {
    return guard;
  }

  const range = parseRange(input.from, input.to);
  if (!range.ok) {
    return range;
  }

  try {
    return ok({
      csv: exportCsv(range.data, getDb()),
      filename: `csitp2027-analytics-${input.from}_${input.to}.csv`,
    });
  } catch {
    return err('INTERNAL', '导出失败，请稍后重试');
  }
}
