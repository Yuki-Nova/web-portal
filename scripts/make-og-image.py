#!/usr/bin/env python3
"""生成站点默认社交分享图 public/og-default.png（1200×630）。

配色取自「星轨雕版 · Nocturne Astrolabe」夜幕主场：
深靛黑 #090e1a、暗玻 #111827、初雪白 #edf2f7、极光冰青 #5eead4、赤朱落印 #f06449。
"""
from __future__ import annotations

import sys
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    raise SystemExit("缺少 Pillow：pip install pillow")

W, H = 1200, 630
BG = (9, 14, 26)
SURFACE = (17, 24, 39)
INK = (237, 242, 247)
INK_MUTED = (148, 163, 184)
ACCENT = (94, 234, 212)
SEAL = (240, 100, 73)
HAIRLINE = (42, 54, 79)

FONT_SERIF = r"C:\Windows\Fonts\NotoSerifSC-VF.ttf"
FONT_SANS = r"C:\Windows\Fonts\NotoSansSC-VF.ttf"
FONT_MONO = r"C:\Windows\Fonts\consola.ttf"

OUT = Path(__file__).resolve().parent.parent / "public" / "og-default.png"


def load(path: str, size: int, fallback: str) -> ImageFont.FreeTypeFont:
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.truetype(fallback, size)


def main() -> int:
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)

    # 内框光学卡片 + 星轨虚线环
    d.rounded_rectangle([32, 32, W - 33, H - 33], radius=16, fill=SURFACE, outline=HAIRLINE, width=2)
    d.ellipse([760, -140, 1340, 440], outline=(30, 66, 78), width=2)
    d.ellipse([830, -70, 1270, 370], outline=(42, 92, 98), width=1)
    d.rectangle([32, 32, 240, 36], fill=ACCENT)

    # 赤朱方印「雪」
    seal_size, seal_xy = 112, (966, 136)
    d.rounded_rectangle(
        [seal_xy[0], seal_xy[1], seal_xy[0] + seal_size, seal_xy[1] + seal_size],
        radius=4,
        fill=SEAL,
    )
    seal_font = load(FONT_SERIF, 68, r"C:\Windows\Fonts\STSONG.TTF")
    d.text(
        (seal_xy[0] + seal_size / 2, seal_xy[1] + seal_size / 2 + 2),
        "雪",
        font=seal_font,
        fill=(255, 250, 248),
        anchor="mm",
    )

    # 主标题与副标题
    d.text((92, 212), "yuki's stop", font=load(FONT_SERIF, 88, r"C:\Windows\Fonts\georgia.ttf"), fill=INK)
    d.rectangle([94, 344, 214, 348], fill=ACCENT)
    d.text(
        (92, 384),
        "星轨雕版 · 诗词 · 填词工坊与影廊图录",
        font=load(FONT_SANS, 34, r"C:\Windows\Fonts\msyh.ttc"),
        fill=INK_MUTED,
    )

    d.text((94, H - 96), "yukinova.top", font=load(FONT_MONO, 22, FONT_MONO), fill=ACCENT)

    img.save(OUT, "PNG", optimize=True)
    print(f"已生成 {OUT} ({OUT.stat().st_size} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
