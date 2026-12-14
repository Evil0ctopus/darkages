"""Slice art/concepts/icons-sheet-v*.png and items-sheet-v7.png (white background grids) into location and item icons.

Usage: python3 tools/slice_icons.py   (requires Pillow)
Locations go to public/locations/{id}.png, items to public/items/{id}.png (96px, like the other item icons).
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SIZE = 96
SHEETS = {
    "icons-sheet-v1.png": [
        ("locations/harbor", "locations/forest", "locations/ruins", "locations/keep"),
        ("locations/marsh", "locations/crypt", "locations/gull", "locations/skerry"),
        ("locations/falls", "locations/pine", "locations/quarry", "locations/spire"),
        ("locations/caldera", "items/rift_key", "items/ember_core", None),
    ],
    "items-sheet-v7.png": [("items/ember_blade", "items/ember_plate", "items/ember_charm")],  # 3x1, 1536x1024
}


def key_out(img):
    # Flood-fill near-white from the border so white details inside an icon survive.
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
        if min(r, g, b) < 232:
            continue
        px[x, y] = (0, 0, 0, 0)
        stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return img


def main():
    for sheet_name, rows in SHEETS.items():
        sheet = Image.open(ROOT / "art/concepts" / sheet_name).convert("RGBA")
        cw, ch = sheet.width // len(rows[0]), sheet.height // len(rows)
        for r, row in enumerate(rows):
            for c, name in enumerate(row):
                if not name:
                    continue
                cell = key_out(sheet.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch)))
                cell = cell.crop(cell.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
                scale = (SIZE - 4) / max(cell.size)
                cell = cell.resize((max(1, round(cell.width * scale)), max(1, round(cell.height * scale))), Image.NEAREST)
                canvas = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
                canvas.paste(cell, ((SIZE - cell.width) // 2, (SIZE - cell.height) // 2), cell)
                out = ROOT / "public" / f"{name}.png"
                out.parent.mkdir(parents=True, exist_ok=True)
                canvas.save(out)
                print("wrote", out.relative_to(ROOT))


main()
