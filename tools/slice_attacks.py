"""Slice attack-pose sheets (transparent, equal grid) into public/sprites/{id}_attack.png.

Requires Pillow. Each sheet is a COLS x len(rows) grid; each cell holds one class.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/sprites"
OUT_SIZE = 256
COLS = 3
SHEETS = {
    "attack-sheet-v1.png": [
        ["duelist", "chronomancer", "conjurer"],
        ["minstrel", "earthshaper", "seer"],
    ],
    "attack-sheet-v2.png": [
        ["knight", "archer", "monk"],
        ["thief", "black_mage", "white_healer"],
    ],
    "attack-sheet-v3.png": [
        ["lancer", "alchemist", "paladin"],
        ["ninja", "berserker", "sage"],
    ],
    "attack-sheet-v4.png": [  # opaque white background: keyed out
        ["warden", "hexer", "ranger"],
        ["druid", "gladiator", "artificer"],
    ],
}


WHITE_BG = {"attack-sheet-v4.png"}


def key_white(img):
    # Flood-fill near-white from the borders so white inside sprites (beards, shine) survives.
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
        if min(r, g, b) < 235:
            continue
        px[x, y] = (0, 0, 0, 0)
        stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return img


def main():
    for sheet_name, rows in SHEETS.items():
        sheet = Image.open(ROOT / "art/sprites" / sheet_name).convert("RGBA")
        cw, ch = sheet.width // COLS, sheet.height // len(rows)
        for r, names in enumerate(rows):
            for c, name in enumerate(names):
                cell = sheet.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
                if sheet_name in WHITE_BG:
                    cell = key_white(cell)
                sprite = cell.crop(cell.getbbox())
                fit = (OUT_SIZE - 8) / max(sprite.size)
                sprite = sprite.resize((round(sprite.width * fit), round(sprite.height * fit)), Image.LANCZOS)
                canvas = Image.new("RGBA", (OUT_SIZE, OUT_SIZE), (0, 0, 0, 0))
                canvas.paste(sprite, ((OUT_SIZE - sprite.width) // 2, OUT_SIZE - sprite.height - 4), sprite)
                canvas.save(OUT / f"{name}_attack.png")
    print("wrote", len(list(OUT.glob("*_attack.png"))), "attack poses")


if __name__ == "__main__":
    main()
