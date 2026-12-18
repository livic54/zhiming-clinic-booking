#!/usr/bin/env python3
"""Generate the PWA icons (public/icon-192.png, public/icon-512.png).

The icons are binary assets, so they are not stored in git — run this
script to regenerate them:

    python3 scripts/generate-icons.py

Requires: Pillow (pip install pillow)
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public")

# Deep TCM-green, matching the site's --primary: 160 45% 18%
BG = (25, 67, 52, 255)
FG = (246, 243, 232, 255)  # warm off-white


def draw_icon(size: int, path: str) -> None:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # Rounded-square background
    radius = int(size * 0.22)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=BG)
    # Stylised acupuncture-needle "spark" in the centre
    cx, cy = size / 2, size / 2
    r = size * 0.26  # outer ring
    lw = max(2, int(size * 0.045))
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=FG, width=lw)
    # Eight short rays around the ring (like a compass / herbal star)
    import math

    for i in range(8):
        a = math.pi / 4 * i
        r1, r2 = r * 1.18, r * 1.45
        x1, y1 = cx + r1 * math.cos(a), cy + r1 * math.sin(a)
        x2, y2 = cx + r2 * math.cos(a), cy + r2 * math.sin(a)
        d.line([x1, y1, x2, y2], fill=FG, width=lw)
    # Centre dot (needle handle)
    dr = size * 0.07
    d.ellipse([cx - dr, cy - dr, cx + dr, cy + dr], fill=FG)
    img.save(path)
    print(f"wrote {path}")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    draw_icon(192, os.path.join(OUT, "icon-192.png"))
    draw_icon(512, os.path.join(OUT, "icon-512.png"))
