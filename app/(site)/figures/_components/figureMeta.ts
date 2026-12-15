// 图注的三行元数据（n / 统计量 / 口径）不另写一份，全部从 content/claims.json 里
// 该图 already 登记的口径里推导：图引用了哪些 claim，就用这些 claim 的标签、数值与「口径」括注。
// 这样一旦 claims.json 改了数值，图注跟着变，不会出现「图注与页脚数字不一致」的第二套事实。
import { getClaim, type ClaimId } from '@/lib/claims';
import type { Locale } from '@/lib/i18n/config';

export interface FigureMetaItem {
  label: string;
  value: string;
}

export interface FigureMeta {
  /** 样本量 / 数据规模；空数组表示这张图没有在清单里登记样本量。 */
  n: FigureMetaItem[];
  /** 统计量：标签 + 数值（含单位），最多三条，上下界合成一个区间。 */
  statistics: FigureMetaItem[];
  /** 口径：把相关 claim 的「（口径：…）」括注拼起来，说明能说明什么、不能说明什么。 */
  scope: string;
}

export interface FigureMetaInput {
  id: string;
  relatedClaims: readonly string[];
  source: string;
}

export interface FigureDatasetLink {
  id: string;
  file: string;
  title: string;
  rowCount: number;
}

/**
 * 少数图的样本量由正文口径点名，但 figure.relatedClaims 没重复登记；这里只做指路或显式留空，不引入新数字。
 * 显式登记为空数组表示「这张图不单列 n」——不再回退成派生表行数；试验/文件/stage/调用这类规模量
 * 只在 claims 里明确登记、且确实就是这个图的样本量时才用。
 */
const N_CLAIM_OVERRIDES: Readonly<Record<string, readonly string[]>> = {
  // Qwen3-VL 空白对照的 claim 口径写明「在 Open-i 上」，因此样本量取 Open-i 那一层。
  'main-fig05-blank-null': ['data.openi_studies'],
  // 吞吐图画的是批大小与每图秒数，不是样本量；bench.frozen_files 是冻结文件数，不能当 n。
  'bench-fig3-batch': [],
};

/** 样本量类 claim 的单位优先级：先研究数，再试验/文件/stage/调用。 */
const N_UNIT_ORDER: readonly string[] = ['studies', 'trials', 'files', 'stages', 'calls'];

const STUDIES_SUFFIX_ZH = /(评测研究|跨院研究|报告生成研究|评测集|合规数|研究)$/;
const STUDIES_SUFFIX_EN = /( evaluation studies|cross-hospital studies|report-generation studies| compliant count| studies)$/i;

const BOUND_SUFFIX_EN = /\s*(lower|upper) bound$/i;

/** 「NIH ChestX-ray14 评测研究」→「NIH ChestX-ray14」：图注里只留能区分数据集的那几个字。 */
function shortLabel(label: string, locale: Locale): string {
  const pattern = locale === 'zh' ? STUDIES_SUFFIX_ZH : STUDIES_SUFFIX_EN;
  const shortened = label.replace(pattern, '').trim();

  return shortened.length === 0 ? label : shortened;
}

function numericValue(value: number | string): number {
  const parsed = typeof value === 'number' ? value : Number(value);

  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function splitBound(label: string): { stripped: string; bound: 'lo' | 'hi' | null } {
  const zhBound = label.endsWith('下界') ? '下界' : label.endsWith('上界') ? '上界' : null;
  if (zhBound !== null) {
    return {
      stripped: label.slice(0, label.length - zhBound.length).trim(),
      bound: zhBound === '下界' ? 'lo' : 'hi',
    };
  }

  const match = BOUND_SUFFIX_EN.exec(label);
  if (match === null) {
    return { stripped: label.trim(), bound: null };
  }

  return {
    stripped: label.slice(0, match.index).trim(),
    bound: /lower/i.test(match[1] ?? '') ? 'lo' : 'hi',
  };
}

interface GroupedClaim {
  id: string;
  display: string;
  label: string;
  unitLabel: string;
  context: string;
  unit: string;
  value: number;
  bound: 'lo' | 'hi' | null;
}

function readClaim(id: string, locale: Locale): GroupedClaim {
  const claim = getClaim(id as ClaimId, locale);
  const { stripped, bound } = splitBound(claim.label[locale]);

  return {
    id: claim.id,
    display: claim.display,
    label: stripped,
    unitLabel: claim.unitLabel[locale],
    context: claim.context[locale],
    unit: claim.unit,
    value: numericValue(claim.value),
    bound,
  };
}

function formatWithUnit(claim: GroupedClaim): string {
  return claim.unitLabel.length === 0 ? claim.display : `${claim.display} ${claim.unitLabel}`;
}

/** 从「…（口径：…）」里取出括注内容；中英两套括号都认，取不到就返回 null。 */
function extractScope(claim: GroupedClaim): string | null {
  const context = claim.context;

  const zhMarker = context.indexOf('（口径');
  if (zhMarker !== -1) {
    const colon = context.indexOf('：', zhMarker);
    const close = context.indexOf('）', zhMarker);
    if (colon !== -1 && close > colon) {
      return context.slice(colon + 1, close).trim();
    }
  }

  const enMarker = context.indexOf('(scope:');
  if (enMarker !== -1) {
    const close = context.indexOf(')', enMarker);
    if (close !== -1) {
      return context.slice(enMarker + '(scope:'.length, close).trim();
    }
  }

  return null;
}

/** 同一组上下界合成为「0.5001–0.6270」；其余 claim 各自成条。最多三条。 */
function buildStatistics(claims: readonly GroupedClaim[]): FigureMetaItem[] {
  const order: string[] = [];
  const groups = new Map<string, GroupedClaim[]>();

  for (const claim of claims) {
    const existing = groups.get(claim.label);
    if (existing === undefined) {
      groups.set(claim.label, [claim]);
      order.push(claim.label);
    } else {
      existing.push(claim);
    }
  }

  const items: FigureMetaItem[] = [];

  for (const label of order) {
    const group = groups.get(label) ?? [];
    const low = group.find((claim) => claim.bound === 'lo');
    const high = group.find((claim) => claim.bound === 'hi');

    if (low !== undefined && high !== undefined && group.length === 2) {
      const suffix = high.unitLabel.length === 0 ? '' : ` ${high.unitLabel}`;
      items.push({ label, value: `${low.display}–${high.display}${suffix}` });
      continue;
    }

    for (const claim of group) {
      items.push({ label: claim.label, value: formatWithUnit(claim) });
    }
  }

  return items.slice(0, 3);
}

function buildN(claims: readonly GroupedClaim[], locale: Locale): FigureMetaItem[] {
  for (const unit of N_UNIT_ORDER) {
    const matched = claims.filter((claim) => claim.unit === unit && claim.value > 0);
    if (matched.length === 0) {
      continue;
    }

    // 研究数是「例」，直接给数据集名 + 数量；试验/文件/调用沿用 claim 自己的标签。
    if (unit === 'studies') {
      return matched.slice(0, 3).map((claim) => ({
        label: shortLabel(claim.label, locale),
        value: `${claim.display} ${claim.unitLabel}`.trim(),
      }));
    }

    return matched.slice(0, 3).map((claim) => ({
      label: claim.label,
      value: `${claim.display} ${claim.unitLabel}`.trim(),
    }));
  }

  // 取不到样本量就留空（页面显示 labels.sampleSizeMissing），不拿派生表行数冒充 n：
  // 行数已经显示在数据表卡片上，它既不是样本量，也不是这张图画的量。
  return [];
}

function matchDataset(file: string, datasets: readonly FigureDatasetLink[]): FigureDatasetLink | undefined {
  return datasets.find((dataset) => file.includes(dataset.file.split('/').pop() ?? dataset.file));
}

/**
 * 推导一张图的图注元数据。
 * `source` 里出现某张派生表文件名时，同时给出「查看数据」的去处与行数口径。
 */
export function deriveFigureMeta(
  input: FigureMetaInput,
  locale: Locale,
  datasets: readonly FigureDatasetLink[],
): { meta: FigureMeta; dataset: FigureDatasetLink | undefined } {
  const hasNOverride = Object.hasOwn(N_CLAIM_OVERRIDES, input.id);
  const overrideIds = N_CLAIM_OVERRIDES[input.id] ?? [];
  const claimIds = [...overrideIds, ...input.relatedClaims];
  const claims = claimIds.map((id) => readClaim(id, locale));
  const dataset = matchDataset(input.source, datasets);

  const datasetLinkedClaims = claims.filter((claim) => N_UNIT_ORDER.includes(claim.unit));
  const metricClaims = claims.filter((claim) => !N_UNIT_ORDER.includes(claim.unit));

  const scopeParts: string[] = [];
  for (const claim of [...metricClaims, ...datasetLinkedClaims]) {
    const scope = extractScope(claim);
    if (scope === null || scope.length === 0 || scopeParts.includes(scope)) {
      continue;
    }
    scopeParts.push(scope);
    if (scopeParts.length >= 3) {
      break;
    }
  }

  const overrideClaims = claims.filter((claim) => overrideIds.includes(claim.id));
  const n = hasNOverride
    ? overrideClaims.map((claim) => ({
        label: shortLabel(claim.label, locale),
        value: `${claim.display} ${claim.unitLabel}`.trim(),
      }))
    : buildN(datasetLinkedClaims, locale);

  // 有的图整张图就是计数（stage / 文件 / 调用）：这时统计量就是这些规模量本身。
  // studies 只作样本量（n），不再重复塞进统计量；否则「只有样本量 claim」的图会把 n 当统计量再列一遍。
  const scaleClaims = datasetLinkedClaims.filter((claim) => claim.unit !== 'studies');
  const metricStatistics = buildStatistics(metricClaims);
  const statistics =
    metricStatistics.length > 0
      ? metricStatistics
      : scaleClaims.slice(0, 3).map((claim) => ({
          label: claim.label,
          value: formatWithUnit(claim),
        }));

  return {
    meta: {
      n,
      statistics,
      scope: scopeParts.join(locale === 'zh' ? '；' : '; '),
    },
    dataset,
  };
}
