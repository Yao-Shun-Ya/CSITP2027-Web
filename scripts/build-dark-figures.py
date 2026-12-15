# -*- coding: utf-8 -*-
"""生成全部图的暗色版（*_dark.webp）。

## 为什么不能一律反相
初版对每张图都用 `L' = 232 - 0.8078 L` 一律反相，结果 `mgd/qualitative_v2`
（本身就是**黑底白掩膜**）被反相成「白底黑掩膜」—— 57.9% 像素亮度 > 200，
在暗色页上变成全页最亮的块，正好又变回要消灭的「发光白纸」。

所以按图自身的底色选变换：
- **浅底图**（中位亮度 > 140）：反相 —— 白底→深面、黑字→亮字，色相保住
- **深底图**（中位亮度 ≤ 140）：不做反相；中间调按 `L' = 26 + 0.8078 L` 提亮，
  高光（L > 150）软压缩到 180 —— 黑底仍是深面、白色内容仍清晰，但大面积白掩膜
  不再是全站最亮的块（见下）。

深底图单独定映射的原因：`mgd/qualitative_v2` 是黑底白掩膜，约 28% 像素是纯白。
沿用 0.8078 的斜率会把白掩膜推到 ~204，实测 >200 亮像素 27.5%（全站其余 21 张
暗色图都 ≤ 4.8%）。只把斜率调小（如 0.70）仍会把 25.8% 的纯白像素留在 200 以上；
所以改成「中间调保留 + 高光软压缩」：白掩膜落在 180（#b4b4b4），与底色 26 的对比
仍然清晰，网格/照片的中间调也不被压灰。自检把 >200 占比 ≤ 10% 作为硬阈值。

两种变换都只动 LAB 的 L 通道，a/b 不动，所以色相与饱和不变。

用法：
    python scripts/build-dark-figures.py                 # 重生成全部 *_dark.webp
    python scripts/build-dark-figures.py qualitative_v2  # 只重生成路径匹配的图
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(r"D:\CSITP2027\09_Web")
FIGDIR = ROOT / "public" / "figures"

DARK_FLOOR = 26.0  # 白 → 深面
LIGHT_CEIL = 232.0  # 黑 → 亮字
SPAN = LIGHT_CEIL - DARK_FLOOR  # 206
DARK_BG_THRESHOLD = 140.0

# 深底图的高光软压缩参数（详见模块说明）。
DEEP_KNEE = 150.0  # 中间调与高光的分界（源图 LAB L）
DEEP_HIGHLIGHT_CEIL = 180.0  # 纯白掩膜压到 ~#b4b4b4，与底色 26 对比仍清晰
# 暗色版 L > 200 的像素占比上限（%）；超过即视为变换选错，脚本以非零退出。
BRIGHT_LIMIT = 10.0


def analyze(img: Image.Image) -> tuple[np.ndarray, float]:
    rgb = img.convert("RGB")
    lab = np.asarray(rgb.convert("LAB")).astype(np.float32)
    return lab, float(np.median(lab[..., 0]))


def darken(lab: np.ndarray, invert: bool) -> Image.Image:
    out = lab.copy()
    L = out[..., 0]
    if invert:
        out[..., 0] = (LIGHT_CEIL - L * SPAN / 255.0).clip(0, 255)
    else:
        # 深底图：中间调沿原斜率提亮，高光软压缩到 DEEP_HIGHLIGHT_CEIL。
        base = DARK_FLOOR + L * SPAN / 255.0
        knee = DARK_FLOOR + DEEP_KNEE * SPAN / 255.0
        slope = (DEEP_HIGHLIGHT_CEIL - knee) / (255.0 - DEEP_KNEE)
        out[..., 0] = np.where(L <= DEEP_KNEE, base, knee + (L - DEEP_KNEE) * slope).clip(0, 255)
    return Image.fromarray(out.astype(np.uint8), mode="LAB").convert("RGB")


def main(argv: list[str]) -> int:
    filters = [arg.lower() for arg in argv]
    targets = sorted(
        p
        for p in FIGDIR.rglob("*.png")
        if not p.name.endswith("_dark.png") and ".thumb." not in p.name
    )
    if filters:
        targets = [p for p in targets if any(f in p.relative_to(FIGDIR).as_posix().lower() for f in filters)]
    if not targets:
        print("没有找到图")
        return 1

    total_out = 0
    inverted = stretched = 0
    over_limit: list[str] = []
    for src in targets:
        out = src.with_name(src.stem + "_dark.webp")
        with Image.open(src) as im:
            lab, median_l = analyze(im)
        invert = median_l > DARK_BG_THRESHOLD
        d = darken(lab, invert)
        d.save(out, format="WEBP", quality=94, method=6)

        # 质量自检：暗色版的「过亮像素占比」必须低于硬阈值，否则说明变换选错了。
        # 注意量的是落盘后的 WebP（有损编码会产生少量振铃，不能只看编码前的数组）。
        dl = np.asarray(d.convert("LAB"))[..., 0].astype(np.float32)
        bright = float((dl > 200).mean() * 100)
        total_out += out.stat().st_size
        inverted += int(invert)
        stretched += int(not invert)
        over = bright > BRIGHT_LIMIT
        if over:
            over_limit.append(str(src.relative_to(FIGDIR)))
        flag = f"  ← 超过 >200 占比上限 {BRIGHT_LIMIT:.0f}%，检查变换" if over else ""
        print(
            f"  {str(src.relative_to(FIGDIR)):42s} 中位L={median_l:5.1f} "
            f"{'反相' if invert else '高光压缩'} 亮像素={bright:4.1f}% "
            f"{out.stat().st_size/1024:6.1f} KB{flag}"
        )

    print(f"\n共 {len(targets)} 张：反相 {inverted} 张、高光压缩 {stretched} 张；暗色版合计 {total_out/1024:.0f} KB")
    if over_limit:
        print(f"✗ 以下暗色图 >200 亮像素超过 {BRIGHT_LIMIT:.0f}%：" + "、".join(over_limit))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
