"""Slice the art/sprites/classes-sheet-v*.png sheets into per-class front/back PNGs with transparent backgrounds.

Usage: python3 tools/slice_sprites.py
Requires Pillow. Layout: 4 columns, one row per entry in SHEETS; each row holds two classes as (front, back) pairs.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/sprites"
SHEETS = {
    "classes-sheet-v1.png": [
        ["knight", "archer"],
        ["monk", "thief"],
        ["black_mage", "white_healer"],
        ["lancer", "alchemist"],
    ],
    "classes-sheet-v2.png": [
        ["paladin", "ninja"],
        ["berserker", "sage"],
    ],
    "classes-sheet-v3.png": [  # already transparent: no chroma key needed
        ["duelist", "chronomancer"],
        ["conjurer", "minstrel"],
        ["earthshaper", "seer"],
    ],
    "classes-sheet-v4.png": [  # green key
        ["warden", "hexer"],
        ["ranger", "druid"],
        ["gladiator", "artificer"],
    ],
}
OUT_SIZE = 256
COMPONENT_SHEETS = {"classes-sheet-v4.png"}  # figures overlap grid lines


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


def split_components(sheet, cols, rows):
    """Cut a keyed sheet into cols x rows cells by connected component, so figures that overlap grid lines stay whole."""
    sheet = key_out(sheet)
    px = sheet.load()
    w, h = sheet.size
    label = {}
    comps = []
    for sy in range(h):
        for sx in range(w):
            if px[sx, sy][3] == 0 or (sx, sy) in label:
                continue
            pts, stack = [], [(sx, sy)]
            label[(sx, sy)] = len(comps)
            while stack:
                x, y = stack.pop()
                pts.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1), (x + 1, y + 1), (x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] and (nx, ny) not in label:
                        label[(nx, ny)] = len(comps)
                        stack.append((nx, ny))
            comps.append(pts)
    cw, ch = w / cols, h / rows
    cells = {}
    for pts in comps:
        if len(pts) < 40:
            continue
        cx = sum(p[0] for p in pts) / len(pts)
        cy = sum(p[1] for p in pts) / len(pts)
        cells.setdefault((int(cy // ch), int(cx // cw)), []).extend(pts)
    out = {}
    for key, pts in cells.items():
        cell = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        cp = cell.load()
        for x, y in pts:
            cp[x, y] = px[x, y]
        out[key] = cell
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for sheet_name, rows in SHEETS.items():
        sheet = Image.open(ROOT / "art/sprites" / sheet_name)
        cw, ch = sheet.width // 4, sheet.height // len(rows)
        split = split_components(sheet.convert("RGBA"), 4, len(rows)) if sheet_name in COMPONENT_SHEETS else None
        for row, names in enumerate(rows):
            for i, name in enumerate(names):
                for j, view in enumerate(("front", "back")):
                    col = i * 2 + j
                    cell = split[(row, col)] if split else sheet.crop((col * cw, row * ch, (col + 1) * cw, (row + 1) * ch)).convert("RGBA")
                    if not split and cell.getpixel((0, 0))[3] != 0:
                        cell = key_out(cell)
                    sprite = cell.crop(cell.getbbox())
                    fit = (OUT_SIZE - 8) / max(sprite.size)
                    if fit < 1:  # larger sheets (v2) are downscaled to the common sprite size
                        sprite = sprite.resize((round(sprite.width * fit), round(sprite.height * fit)), Image.LANCZOS)
                    canvas = Image.new("RGBA", (OUT_SIZE, OUT_SIZE), (0, 0, 0, 0))
                    # bottom-center align so every class stands on the same baseline
                    canvas.paste(sprite, ((OUT_SIZE - sprite.width) // 2, OUT_SIZE - sprite.height - 4), sprite)
                    canvas.save(OUT / f"{name}_{view}.png")
    print("wrote", len(list(OUT.glob("*_front.png"))), "class fronts to", OUT)


if __name__ == "__main__":
    main()
