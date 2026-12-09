#!/usr/bin/env python3
"""Generator icon launcher Blume dari bunga asli Figma (Android + iOS).

Master: background #A8DB95 dengan bunga di tengah, ukuran 64% canvas agar aman
dari pemotongan mask launcher. Bukan lagi placeholder dua lingkaran.

Cara pakai:
    python scripts/gen_icons.py

@format
"""

import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / "assets" / "brand"
LOGO_PATH = ASSETS_DIR / "blume-flower.png"
MASTER_PATH = ASSETS_DIR / "app-icon-master.png"
RES_DIR = ROOT / "android" / "app" / "src" / "main" / "res"
IOS_DIR = ROOT / "ios" / "Blume" / "Images.xcassets" / "AppIcon.appiconset"

MASTER_SIZE = 1024
BG_COLOR = "#A8DB95"
LOGO_RATIO = 0.64

DENSITIES = {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}

# idiom, size Xcode, scale, sisi PNG sebenarnya.
IOS_SIZES = [
    ("iphone", "20x20", "2x", 40),
    ("iphone", "20x20", "3x", 60),
    ("iphone", "29x29", "2x", 58),
    ("iphone", "29x29", "3x", 87),
    ("iphone", "40x40", "2x", 80),
    ("iphone", "40x40", "3x", 120),
    ("iphone", "60x60", "2x", 120),
    ("iphone", "60x60", "3x", 180),
    ("ios-marketing", "1024x1024", "1x", 1024),
]


def build_master() -> Image.Image:
    """Background hijau penuh + bunga transparan di safe zone launcher."""
    logo = Image.open(LOGO_PATH).convert("RGBA")
    side = round(MASTER_SIZE * LOGO_RATIO)
    logo.thumbnail((side, side), Image.Resampling.LANCZOS)

    master = Image.new("RGBA", (MASTER_SIZE, MASTER_SIZE), BG_COLOR)
    x = (MASTER_SIZE - logo.width) // 2
    y = (MASTER_SIZE - logo.height) // 2
    master.alpha_composite(logo, (x, y))
    return master


def round_mask(size: int) -> Image.Image:
    """Mask lingkaran dengan supersampling agar tepi tidak bergerigi."""
    scale = 4
    big = Image.new("L", (size * scale, size * scale), 0)
    draw = ImageDraw.Draw(big)
    draw.ellipse([0, 0, size * scale - 1, size * scale - 1], fill=255)
    return big.resize((size, size), Image.Resampling.LANCZOS)


def generate_android(master: Image.Image) -> None:
    for density, size in DENSITIES.items():
        out_dir = RES_DIR / f"mipmap-{density}"
        out_dir.mkdir(parents=True, exist_ok=True)

        icon = master.convert("RGB").resize((size, size), Image.Resampling.LANCZOS)
        icon.save(out_dir / "ic_launcher.png")

        icon_round = icon.convert("RGBA")
        icon_round.putalpha(round_mask(size))
        icon_round.save(out_dir / "ic_launcher_round.png")
        print(f"OK Android mipmap-{density}: {size}px")


def generate_ios(master: Image.Image) -> None:
    IOS_DIR.mkdir(parents=True, exist_ok=True)
    images = []
    for idiom, logical_size, scale, pixels in IOS_SIZES:
        filename = f"icon-{logical_size}@{scale}.png"
        icon = master.convert("RGB").resize((pixels, pixels), Image.Resampling.LANCZOS)
        # App Store menolak alpha; convert RGB di atas memastikan opaque.
        icon.save(IOS_DIR / filename)
        images.append({"idiom": idiom, "scale": scale, "size": logical_size, "filename": filename})
        print(f"OK iOS {logical_size} {scale}: {pixels}px")

    contents = {
        "images": images,
        "info": {"author": "xcode", "version": 1},
    }
    (IOS_DIR / "Contents.json").write_text(json.dumps(contents, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    if not LOGO_PATH.exists():
        raise SystemExit(f"Logo tidak ditemukan: {LOGO_PATH}")
    master = build_master()
    master.convert("RGB").save(MASTER_PATH)
    generate_android(master)
    generate_ios(master)
    print(f"Master: {MASTER_PATH}")


if __name__ == "__main__":
    main()
