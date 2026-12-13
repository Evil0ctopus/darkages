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
}


def main():
    for sheet_name, rows in SHEETS.items():
        sheet = Image.open(ROOT / "art/sprites" / sheet_name).convert("RGBA")
        cw, ch = sheet.width // COLS, sheet.height // len(rows)
        for r, names in enumerate(rows):
            for c, name in enumerate(names):
                cell = sheet.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
                sprite = cell.crop(cell.getbbox())
                fit = (OUT_SIZE - 8) / max(sprite.size)
                sprite = sprite.resize((round(sprite.width * fit), round(sprite.height * fit)), Image.LANCZOS)
                canvas = Image.new("RGBA", (OUT_SIZE, OUT_SIZE), (0, 0, 0, 0))
                canvas.paste(sprite, ((OUT_SIZE - sprite.width) // 2, OUT_SIZE - sprite.height - 4), sprite)
                canvas.save(OUT / f"{name}_attack.png")
    print("wrote", len(list(OUT.glob("*_attack.png"))), "attack poses")


if __name__ == "__main__":
    main()
