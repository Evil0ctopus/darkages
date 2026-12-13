"""Slice art/sprites/classes-sheet-v1.png into per-class front/back PNGs with transparent backgrounds.

Usage: python3 tools/slice_sprites.py
Requires Pillow. Layout: 4x4 grid; each row holds two classes as (front, back) pairs.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SHEET = ROOT / "art/sprites/classes-sheet-v1.png"
OUT = ROOT / "public/sprites"
CLASSES = [
    ["knight", "archer"],
    ["monk", "thief"],
    ["black_mage", "white_healer"],
    ["lancer", "alchemist"],
]
OUT_SIZE = 256


def is_key(r, g, b):
    return g > 140 and g - max(r, b) > 60


def key_out(img):
    # Flood-fill from the cell border so greens inside the sprite (cloaks, potions) survive.
    img = img.convert("RGBA")
    px = img.load()
    w, h = img.size
    seen = set()
    stack = [(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)]
    while stack:
        x, y = stack.pop()
        if (x, y) in seen or not (0 <= x < w and 0 <= y < h):
            continue
        seen.add((x, y))
        r, g, b, _ = px[x, y]
        if not is_key(r, g, b):
            continue
        px[x, y] = (0, 0, 0, 0)
        stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    # despill green fringe on opaque pixels touching the cleared background
    for x, y in list(seen):
        r, g, b, a = px[x, y]
        if a and g > max(r, b) + 20:
            px[x, y] = (r, max(r, b), b, a)
    # enclosed background pockets (inside bows, staffs, arms) are near-pure key green
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            if r < 40 and g > 235 and b < 40:
                px[x, y] = (0, 0, 0, 0)
    return img


def main():
    sheet = Image.open(SHEET)
    cw, ch = sheet.width // 4, sheet.height // 4
    OUT.mkdir(parents=True, exist_ok=True)
    for row, names in enumerate(CLASSES):
        for i, name in enumerate(names):
            for j, view in enumerate(("front", "back")):
                col = i * 2 + j
                cell = key_out(sheet.crop((col * cw, row * ch, (col + 1) * cw, (row + 1) * ch)))
                sprite = cell.crop(cell.getbbox())
                canvas = Image.new("RGBA", (OUT_SIZE, OUT_SIZE), (0, 0, 0, 0))
                # bottom-center align so every class stands on the same baseline
                canvas.paste(sprite, ((OUT_SIZE - sprite.width) // 2, OUT_SIZE - sprite.height - 4), sprite)
                canvas.save(OUT / f"{name}_{view}.png")
    print("wrote", len(list(OUT.glob("*.png"))), "sprites to", OUT)


if __name__ == "__main__":
    main()
