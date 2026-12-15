// /verify 的清单匹配逻辑：真实站内素材（清单 path 带目录）与浏览器拖入的 File（只有 basename）。
// 守三件契约：
//   1. 拖入 `fig01_four_reversals.png` 必须命中 `/figures/main/fig01_four_reversals.png`（V-1 回归）；
//   2. 同 basename 的 gland / eyelid 掩膜都进候选，由哈希决定命中哪一个；
//   3. 不在清单里的文件名返回空候选（页面显示「不在清单里」而不是误判）。
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildManifestIndex,
  candidatesForFile,
  matchDigest,
  type VerifyManifestEntry,
} from '../lib/verify/match';

const ENTRIES: VerifyManifestEntry[] = [
  { path: '/figures/main/fig01_four_reversals.png', sha256: 'a'.repeat(64), origin: 'source' },
  { path: '/data/csv/crossmodal_p1.csv', sha256: 'b'.repeat(64), origin: 'source' },
  // 同名不同目录不同哈希：gland vs eyelid 掩膜
  { path: '/data/gland_masks/DMI_OD_LOWER_REFLECTED_IR_10408283.png', sha256: 'c'.repeat(64), origin: 'landed' },
  { path: '/data/eyelid_masks/DMI_OD_LOWER_REFLECTED_IR_10408283.png', sha256: 'd'.repeat(64), origin: 'landed' },
  // 兼容：清单里只存文件名的旧格式
  { path: 'legacy_only.png', sha256: 'e'.repeat(64), origin: 'source' },
];

const index = buildManifestIndex(ENTRIES);

test('拖入真实站内素材：basename 命中清单里带目录的条目', () => {
  const candidates = candidatesForFile(index, 'fig01_four_reversals.png');
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0]?.path, '/figures/main/fig01_four_reversals.png');
  assert.equal(candidates[0]?.origin, 'source');
  assert.equal(matchDigest(candidates, 'a'.repeat(64))?.sha256, 'a'.repeat(64));
});

test('同 basename 的 gland / eyelid 掩膜：两个候选都在，按哈希各归各位', () => {
  const name = 'DMI_OD_LOWER_REFLECTED_IR_10408283.png';
  const candidates = candidatesForFile(index, name);
  assert.equal(candidates.length, 2);
  assert.deepEqual(
    candidates.map((c) => c.path).sort(),
    ['/data/eyelid_masks/DMI_OD_LOWER_REFLECTED_IR_10408283.png', '/data/gland_masks/DMI_OD_LOWER_REFLECTED_IR_10408283.png'],
  );

  // gland 的哈希命中 gland（而不是候选第一条）
  const gland = matchDigest(candidates, 'c'.repeat(64));
  assert.equal(gland?.path, '/data/gland_masks/DMI_OD_LOWER_REFLECTED_IR_10408283.png');
  // eyelid 的哈希命中 eyelid
  const eyelid = matchDigest(candidates, 'd'.repeat(64));
  assert.equal(eyelid?.path, '/data/eyelid_masks/DMI_OD_LOWER_REFLECTED_IR_10408283.png');
  // 改了内容的同名文件：没有任何候选命中 → 页面显示「不一致」，而不是错当成一致
  assert.equal(matchDigest(candidates, 'f'.repeat(64)), undefined);
});

test('不在清单里的文件名：返回空候选', () => {
  assert.deepEqual(candidatesForFile(index, 'not-in-manifest.png'), []);
});

test('清单里直接存文件名的旧格式仍可命中', () => {
  const candidates = candidatesForFile(index, 'legacy_only.png');
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0]?.sha256, 'e'.repeat(64));
});

test('哈希为空（文件过大）时不误判命中', () => {
  const candidates = candidatesForFile(index, 'fig01_four_reversals.png');
  assert.equal(matchDigest(candidates, null), undefined);
});
