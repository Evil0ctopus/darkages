"""Slice art/sprites/items-sheet-v*.png (4x3 grid, white background) into public/items/{id}.png.

The white background is removed by flood-filling from the cell border, so white details inside an icon survive.
Usage: python3 tools/slice_items.py   (requires Pillow)
"""
from collections import deque
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public/items"
COLS, ROWS = 4, 3
OUT_SIZE = 96
SHEETS = {
    "items-sheet-v1.png": ["oak_log", "ironbark_log", "copper_ore", "iron_ore", "silver_ore", "raw_gem", "pearl", "bone_dust", "ectoplasm", "herb", "bogroot", "glowcap"],
    "items-sheet-v2.png": ["minnow", "trout", "pike", "salmon", "eel", "mushroom", "cooked_minnow", "grilled_trout", "grilled_pike", "healing_potion", "copper_bar", "iron_bar"],
    "items-sheet-v3.png": ["silver_bar", "copper_sword", "iron_sword", "silver_sword", "copper_dagger", "iron_dagger", "copper_knuckles", "iron_knuckles", "iron_spear", "ironbark_bow", "ironbark_staff", "bone_blade"],
    "items-sheet-v4.png": ["copper_mail", "iron_mail", "silver_mail", "ironbark_vest", "spirit_cloak", "swift_boots", "silver_ring", "tide_pendant", "bone_amulet", "fen_charm"],
}


def key_out_background(cell):
    px = cell.load()
    w, h = cell.size
    is_bg = lambda x, y: min(px[x, y][:3]) > 232
    seen = set()
    q = deque((x, y) for x in range(w) for y in (0, h - 1))
    q.extend((x, y) for y in range(h) for x in (0, w - 1))
    while q:
        x, y = q.popleft()
        if (x, y) in seen or not (0 <= x < w and 0 <= y < h) or not is_bg(x, y):
            continue
        seen.add((x, y))
        px[x, y] = (0, 0, 0, 0)
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return cell


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, ids in SHEETS.items():
        sheet = Image.open(ROOT / "art/sprites" / name).convert("RGBA")
        cw, ch = sheet.width // COLS, sheet.height // ROWS
        for i, item in enumerate(ids):
            r, c = divmod(i, COLS)
            cell = key_out_background(sheet.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch)))
            box = cell.getbbox()
            if not box:
                raise SystemExit(f"{item}: empty cell")
            icon = cell.crop(box)
            scale = (OUT_SIZE - 8) / max(icon.size)
            icon = icon.resize((max(1, round(icon.width * scale)), max(1, round(icon.height * scale))), Image.LANCZOS)
            out = Image.new("RGBA", (OUT_SIZE, OUT_SIZE), (0, 0, 0, 0))
            out.paste(icon, ((OUT_SIZE - icon.width) // 2, (OUT_SIZE - icon.height) // 2), icon)
            out.save(OUT / f"{item}.png")
            print("wrote", item)


if __name__ == "__main__":
    main()
