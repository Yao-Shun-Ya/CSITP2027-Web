# -*- coding: utf-8 -*-
"""生成全部图的暗色版（*_dark.webp）。

## 为什么不能一律反相
初版对每张图都用 `L' = 232 - 0.8078 L` 一律反相，结果 `mgd/qualitative_v2`
（本身就是**黑底白掩膜**）被反相成「白底黑掩膜」—— 57.9% 像素亮度 > 200，
在暗色页上变成全页最亮的块，正好又变回要消灭的「发光白纸」。

所以按图自身的底色选变换：
- **浅底图**（中位亮度 > 140）：反相 —— 白底→深面、黑字→亮字，色相保住
- **深底图**（中位亮度 ≤ 140）：只做亮度拉伸 `L' = 26 + 0.8078 L`
  —— 黑底仍是深面、白色内容仍是亮的，不做反相

两种变换都只动 LAB 的 L 通道，a/b 不动，所以色相与饱和不变。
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
        out[..., 0] = (DARK_FLOOR + L * SPAN / 255.0).clip(0, 255)
    return Image.fromarray(out.astype(np.uint8), mode="LAB").convert("RGB")


def main() -> int:
    targets = sorted(
        p
        for p in FIGDIR.rglob("*.png")
        if not p.name.endswith("_dark.png") and ".thumb." not in p.name
    )
    if not targets:
        print("没有找到图")
        return 1

    total_out = 0
    inverted = stretched = 0
    for src in targets:
        out = src.with_name(src.stem + "_dark.webp")
        with Image.open(src) as im:
            lab, median_l = analyze(im)
        invert = median_l > DARK_BG_THRESHOLD
        d = darken(lab, invert)
        d.save(out, format="WEBP", quality=94, method=6)

        # 质量自检：暗色版的「过亮像素占比」应该很低，否则说明变换选错了
        dl = np.asarray(d.convert("LAB"))[..., 0].astype(np.float32)
        bright = float((dl > 200).mean() * 100)
        total_out += out.stat().st_size
        inverted += int(invert)
        stretched += int(not invert)
        flag = "" if bright < 12 else "  ← 过亮，检查变换"
        print(
            f"  {str(src.relative_to(FIGDIR)):42s} 中位L={median_l:5.1f} "
            f"{'反相' if invert else '拉伸'} 亮像素={bright:4.1f}% "
            f"{out.stat().st_size/1024:6.1f} KB{flag}"
        )

    print(f"\n共 {len(targets)} 张：反相 {inverted} 张、拉伸 {stretched} 张；暗色版合计 {total_out/1024:.0f} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
