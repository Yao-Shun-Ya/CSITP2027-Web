// 数字口径守卫：全站所有对外数字必须经这里输出，组件与页面里不写裸字面量。
// 加载时用 zod 校验结构，并校验 claims.json 与 ids.ts 的 id 集合完全一致，
// 任何一侧漏改都会在构建期抛错，而不是等到页面上出现口径漂移。
import claimsData from '@/content/claims.json';
import { LOCALES, isLocale, type Locale } from '@/lib/i18n/config';
import { CLAIM_IDS, type ClaimId } from './ids';
import { claimsFileSchema, type LocalizedText } from './schema';

export { CLAIM_IDS } from './ids';
export type { ClaimId } from './ids';
export type { LocalizedText } from './schema';

export interface Claim {
  id: string;
  value: number | string;
  display: string;
  displayEn?: string;
  unit: string;
  unitLabel: LocalizedText;
  label: LocalizedText;
  context: LocalizedText;
  source: string;
  forbidden: string[];
}

export interface ForbiddenViolation {
  claimId: string;
  keyword: string;
}

export type ForbiddenCheckResult =
  | { ok: true }
  | { ok: false; violations: ForbiddenViolation[] };

const parsed = claimsFileSchema.parse(claimsData);

const claims: Claim[] = parsed.claims;

const byId = new Map<string, Claim>(claims.map((claim) => [claim.id, claim]));

// ids.ts 是字面量联合类型的唯一来源，必须与 claims.json 双向一致。
const declared = new Set<string>(CLAIM_IDS);
const actual = new Set<string>(claims.map((claim) => claim.id));
const missingInJson = CLAIM_IDS.filter((id) => !actual.has(id));
const missingInIds = claims.map((claim) => claim.id).filter((id) => !declared.has(id));

if (missingInJson.length > 0 || missingInIds.length > 0) {
  throw new Error(
    [
      'claims.json 与 lib/claims/ids.ts 的 id 集合不一致。',
      missingInJson.length > 0 ? `ids.ts 中声明但 JSON 缺失：${missingInJson.join(', ')}` : '',
      missingInIds.length > 0 ? `JSON 中存在但 ids.ts 未声明：${missingInIds.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join(' '),
  );
}

function assertLocale(lang: Locale): void {
  if (!isLocale(lang)) {
    throw new Error(`不支持的语言：${String(lang)}，可选 ${LOCALES.join(' / ')}`);
  }
}

/** 取一条 claim 的完整记录（含中英双语字段）。 */
export function getClaim(id: ClaimId, lang: Locale): Claim {
  assertLocale(lang);

  const claim = byId.get(id);
  if (claim === undefined) {
    throw new Error(`未定义的 claim id：${id}`);
  }

  return claim;
}

/**
 * 返回「数字 + 单位」，例如「270,324 次」。单位为空时只返回数字。
 *
 * 少数 claim 的 display 本身就是中文表述（「27 万余次」「约 6.66 万」），
 * 英文页会原样渲染出中文。这类 claim 用 `displayEn` 提供英文显示；
 * 没有 displayEn 的 claim 回退到 display（数值型 display 语言无关，不需要）。
 */
export function formatClaim(id: ClaimId, lang: Locale): string {
  const claim = getClaim(id, lang);
  const suffix = claim.unitLabel[lang];
  const display = lang === 'en' ? (claim.displayEn ?? claim.display) : claim.display;

  return suffix.length > 0 ? `${display} ${suffix}` : display;
}

/** 返回带口径短语的完整句，用于需要把限定条件一起说清楚的场合。 */
export function claimContext(id: ClaimId, lang: Locale): string {
  return getClaim(id, lang).context[lang];
}

const PLACEHOLDER_PATTERN = /\{\{claim:([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+)(\|context)?\}\}/g;

/**
 * 把 Markdown 里的占位符替换成口径安全的文本。
 * - `{{claim:id}}` 替换成「数字 + 单位」；
 * - `{{claim:id|context}}` 替换成带口径短语的完整句。
 * 未定义的 id 直接抛错，避免占位符被静默留在正文里。
 */
export function expandClaimPlaceholders(markdown: string, lang: Locale): string {
  assertLocale(lang);

  return markdown.replace(PLACEHOLDER_PATTERN, (match, rawId: string, contextFlag?: string) => {
    if (!byId.has(rawId)) {
      throw new Error(`正文引用了未定义的 claim id：${rawId}（占位符 ${match}）`);
    }

    return contextFlag === undefined ? formatClaim(rawId as ClaimId, lang) : claimContext(rawId as ClaimId, lang);
  });
}

/** 列出全部 claim，供 /compliance 与校验脚本使用。 */
export function listClaims(): Claim[] {
  return claims;
}

/** 检查一段文本是否命中任何 claim 的禁止用法关键词。 */
export function assertNoForbiddenUsage(text: string): ForbiddenCheckResult {
  const violations: ForbiddenViolation[] = [];

  for (const claim of claims) {
    for (const keyword of claim.forbidden) {
      if (text.includes(keyword)) {
        violations.push({ claimId: claim.id, keyword });
      }
    }
  }

  return violations.length === 0 ? { ok: true } : { ok: false, violations };
}
