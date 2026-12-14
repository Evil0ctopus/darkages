"""Slice the art/sprites/enemies-sheet-v*.png sheets (transparent or white background) into public/sprites/enemies/{id}.png.

Usage: python3 tools/slice_enemies.py   (requires Pillow)
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/sprites"
# Hand-picked crop boxes (x0, y0, x1, y1) on the 1536x1024 sheet; sprites overlap the even 3x2 grid lines.
SHEETS = {
    "enemies-sheet-v1.png": {
        "slime": (40, 120, 460, 480),
        "wolf": (460, 60, 1030, 470),
        "bandit": (1030, 40, 1500, 500),
        "bandit_archer": (0, 520, 470, 1000),
        "golem": (490, 500, 1040, 1010),
    },
    "enemies-sheet-v2.png": {  # 1024x1024
        "bat": (20, 80, 500, 370),
        "skeleton": (520, 60, 970, 480),
        "wraith": (10, 480, 450, 1010),
        "drake": (430, 500, 1020, 1010),
    },
    "enemies-sheet-v3.png": {  # 1536x1024, white background
        "cinder_imp": (10, 470, 340, 920),
        "magma_colossus": (340, 250, 940, 920),
        "caldera_tyrant": (950, 40, 1530, 960),
    },
    "enemies-sheet-v4.png": {  # 1536x1024, white background
        "frost_sprite": (0, 430, 330, 900),
        "glacier_golem": (330, 240, 920, 940),
        "glacial_wyrm": (920, 10, 1536, 1000),
    },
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
    OUT.mkdir(parents=True, exist_ok=True)
    for sheet_name, boxes in SHEETS.items():
        sheet = Image.open(ROOT / "art/sprites" / sheet_name).convert("RGBA")
        for name, box in boxes.items():
            cell = key_out(sheet.crop(box))
            cell = cell.crop(cell.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
            scale = (OUT_SIZE - 16) / max(cell.size)
            cell = cell.resize((max(1, round(cell.width * scale)), max(1, round(cell.height * scale))), Image.NEAREST)
            canvas = Image.new("RGBA", (OUT_SIZE, OUT_SIZE), (0, 0, 0, 0))
            canvas.paste(cell, ((OUT_SIZE - cell.width) // 2, OUT_SIZE - 8 - cell.height), cell)
            canvas.save(OUT / f"{name}_enemy.png")
            print("wrote", f"{name}_enemy.png")


main()
