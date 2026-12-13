"""Slice art/sprites/tiles-sheet-v*.png (3x3 grids: one biome per row; floor A, floor B, obstacle) into public/tiles/{biome}_{a|b|wall}.png.

Usage: python3 tools/slice_tiles.py   (requires Pillow)
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/tiles"
SHEETS = {
    "tiles-sheet-v1.png": ["grass", "forest", "marsh"],
    "tiles-sheet-v2.png": ["ruins", "keep", "crypt"],
}
VARIANTS = ["a", "b", "wall"]
INSET, SIZE = 14, 128  # trim the dark gap between tiles


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for sheet_name, biomes in SHEETS.items():
        sheet = Image.open(ROOT / "art/sprites" / sheet_name).convert("RGB")
        step = sheet.width / 3
        for r, biome in enumerate(biomes):
            for c, variant in enumerate(VARIANTS):
                box = tuple(round(v) for v in (c * step + INSET, r * step + INSET, (c + 1) * step - INSET, (r + 1) * step - INSET))
                sheet.crop(box).resize((SIZE, SIZE), Image.LANCZOS).save(OUT / f"{biome}_{variant}.png")
    print("wrote", len(list(OUT.glob("*.png"))), "tiles")


main()
