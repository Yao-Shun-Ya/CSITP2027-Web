/**
 * 验证器的清单匹配（纯函数，便于单测）。
 *
 * 背景：`/verify` 的清单条目 path 带目录（`/figures/main/fig01_four_reversals.png`），
 * 而浏览器拖进来的 `File` 只有 basename。早前只按 `/name` 查，导致**所有真实站内素材**
 * 都被判「不在清单里」（V-1）。
 *
 * 还有一处坑：gland 与 eyelid 掩膜**同 basename、不同目录、不同哈希**
 * （`DMI_OD_LOWER_REFLECTED_IR_10408283.png` 各一份）。所以匹配不能「按 basename 取第一条」，
 * 而要留候选集合，等算完哈希再决定命中哪一条。
 */

export interface VerifyManifestEntry {
  path: string;
  sha256: string;
  origin: 'source' | 'landed';
}

export interface VerifyManifestIndex {
  byPath: Map<string, VerifyManifestEntry>;
  byName: Map<string, VerifyManifestEntry[]>;
}

function basename(path: string): string {
  const index = path.lastIndexOf('/');
  return index === -1 ? path : path.slice(index + 1);
}

/** 建索引：全路径 + basename → 候选条目（同 basename 按出现顺序保留全部）。 */
export function buildManifestIndex(entries: readonly VerifyManifestEntry[]): VerifyManifestIndex {
  const byPath = new Map<string, VerifyManifestEntry>();
  const byName = new Map<string, VerifyManifestEntry[]>();

  for (const entry of entries) {
    byPath.set(entry.path, entry);
    const base = basename(entry.path);
    if (base.length === 0) {
      continue;
    }
    const list = byName.get(base) ?? [];
    list.push(entry);
    byName.set(base, list);
  }

  return { byPath, byName };
}

/**
 * 给一个拖入的文件名（basename）找候选条目。
 * 先试全路径（`/${name}` 与裸 `name`，兼容清单里存的是文件名的情况），
 * 再退到 basename 索引。
 */
export function candidatesForFile(
  index: VerifyManifestIndex,
  fileName: string,
): readonly VerifyManifestEntry[] {
  const direct = index.byPath.get(`/${fileName}`) ?? index.byPath.get(fileName);
  if (direct !== undefined) {
    return [direct];
  }

  return index.byName.get(fileName) ?? [];
}

/** 在候选里按哈希找命中条目；没有命中返回 undefined。 */
export function matchDigest(
  candidates: readonly VerifyManifestEntry[],
  digest: string | null,
): VerifyManifestEntry | undefined {
  if (digest === null) {
    return undefined;
  }

  return candidates.find((candidate) => candidate.sha256 === digest);
}
