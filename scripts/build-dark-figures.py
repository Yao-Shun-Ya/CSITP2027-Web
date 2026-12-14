# -*- coding: utf-8 -*-
"""生成全部图的暗色版（*_dark.webp）。

做法：在 LAB 空间只重映射亮度，保留 a/b（色相与饱和）。
  纯白 → 深面（L≈26，约 #161a1e）
  纯黑 → 亮字（L≈232，约 #e6e6e6）
这样图在暗色主题下是「暗房灯箱上的图版」，而不是一块发光的白纸；
曲线颜色、分区底色、标记形状全部保留。

只处理 figures（22 张），并顺带生成 thumb 的暗色版供 blurDataURL 使用。
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(r"D:\CSITP2027\09_Web")
FIGDIR = ROOT / "public" / "figures"

L_MAX = 232.0
L_MIN = 26.0


def darken(img: Image.Image) -> Image.Image:
    rgb = img.convert("RGB")
    lab = rgb.convert("LAB")
    arr = np.asarray(lab).astype(np.float32)
    arr[..., 0] = (L_MAX - arr[..., 0] * (L_MAX - L_MIN) / 255.0).clip(0, 255)
    return Image.fromarray(arr.astype(np.uint8), mode="LAB").convert("RGB")


def main() -> int:
    targets = sorted(
        p
        for p in FIGDIR.rglob("*.png")
        if p.suffix == ".png" and not p.name.endswith("_dark.png") and ".thumb." not in p.name
    )
    if not targets:
        print("没有找到图")
        return 1

    total_in = total_out = 0
    for src in targets:
        out = src.with_name(src.stem + "_dark.webp")
        with Image.open(src) as im:
            d = darken(im)
        # 线稿用接近无损的质量，避免文字边缘出现振铃
        d.save(out, format="WEBP", quality=94, method=6)
        total_in += src.stat().st_size
        total_out += out.stat().st_size
        print(f"  {src.relative_to(FIGDIR)}  {src.stat().st_size/1024:6.1f} KB → {out.stat().st_size/1024:6.1f} KB")

    print(f"\n共 {len(targets)} 张；源 {total_in/1024:.0f} KB → 暗色版 {total_out/1024:.0f} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
