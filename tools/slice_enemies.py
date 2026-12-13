"""Slice art/sprites/enemies-sheet-v1.png (transparent or white background) into public/sprites/enemies/{id}.png.

Usage: python3 tools/slice_enemies.py   (requires Pillow)
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SHEET = ROOT / "art/sprites/enemies-sheet-v1.png"
OUT = ROOT / "public/sprites"
# Hand-picked crop boxes (x0, y0, x1, y1) on the 1536x1024 sheet; sprites overlap the even 3x2 grid lines.
BOXES = {
    "slime": (40, 120, 460, 480),
    "wolf": (460, 60, 1030, 470),
    "bandit": (1030, 40, 1500, 500),
    "bandit_archer": (0, 520, 470, 1000),
    "golem": (490, 500, 1040, 1010),
}
OUT_SIZE = 256


def is_bg(r, g, b):
    return min(r, g, b) > 225


def key_out(img):
    # Flood-fill from the cell border so near-white pixels inside a sprite survive.
    img = img.convert("RGBA")
    if img.getchannel("A").getextrema()[0] < 255:
        return img  # sheet already has real transparency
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
        if not is_bg(r, g, b):
            continue
        px[x, y] = (0, 0, 0, 0)
        stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return img


def main():
    sheet = Image.open(SHEET).convert("RGBA")
    OUT.mkdir(parents=True, exist_ok=True)
    for name, box in BOXES.items():
        cell = key_out(sheet.crop(box))
        cell = cell.crop(cell.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
        scale = (OUT_SIZE - 16) / max(cell.size)
        cell = cell.resize((max(1, round(cell.width * scale)), max(1, round(cell.height * scale))), Image.NEAREST)
        canvas = Image.new("RGBA", (OUT_SIZE, OUT_SIZE), (0, 0, 0, 0))
        canvas.paste(cell, ((OUT_SIZE - cell.width) // 2, OUT_SIZE - 8 - cell.height), cell)
        canvas.save(OUT / f"{name}_enemy.png")
        print("wrote", f"{name}_enemy.png")


main()
