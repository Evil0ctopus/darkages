"""Build battle animation strips from the static sprites: public/sprites/{stem}_anim.png for every *_enemy.png and *_front.png.

Each strip is 8 frames of 128x128 side by side: 0-3 idle (breathing), 4-5 attack (wind-up, strike), 6-7 hit (white flash, red recoil).
Frames are derived from the one approved sprite, so they never drift off-model. Frame order is mirrored by `.sprite` in src/style.css.

Usage: python3 tools/make_frames.py   (requires Pillow)
"""
from pathlib import Path
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
SPRITES = ROOT / "public/sprites"
CELL = 128
# (x stretch, y stretch, x shift, tint) per frame; sprites are anchored at the bottom centre.
FRAMES = [
    (1.00, 1.00, 0, None), (0.99, 1.03, 0, None), (0.98, 1.05, 0, None), (0.99, 1.02, 0, None),
    (1.06, 0.92, 0, None), (1.10, 1.04, 0, None),
    (1.06, 0.94, 0, "flash"), (0.96, 1.03, 0, "recoil"),
]


def tint(img, kind):
    alpha = img.getchannel("A")
    if kind == "flash":
        layer = Image.new("RGBA", img.size, (255, 255, 255, 0))
        out = Image.blend(img, Image.new("RGBA", img.size, (255, 255, 255, 255)), 0.6)
    else:
        layer = Image.new("RGBA", img.size, (255, 60, 60, 255))
        out = ImageChops.multiply(img, layer)
        out = Image.blend(img, out, 0.8)
    del layer
    out.putalpha(alpha)
    return out


def frame(base, sx, sy, dx, kind):
    w, h = max(1, round(base.width * sx)), max(1, round(base.height * sy))
    img = base.resize((w, h), Image.NEAREST)
    if kind:
        img = tint(img, kind)
    cell = Image.new("RGBA", (CELL, CELL), (0, 0, 0, 0))
    cell.paste(img, ((CELL - w) // 2 + dx, CELL - h), img)
    return cell


def main():
    stems = sorted(p.stem for p in SPRITES.glob("*.png") if p.stem.endswith(("_enemy", "_front")))
    for stem in stems:
        base = Image.open(SPRITES / f"{stem}.png").convert("RGBA").resize((CELL, CELL), Image.NEAREST)
        strip = Image.new("RGBA", (CELL * len(FRAMES), CELL), (0, 0, 0, 0))
        for i, (sx, sy, dx, kind) in enumerate(FRAMES):
            strip.paste(frame(base, sx, sy, dx, kind), (i * CELL, 0))
        strip.save(SPRITES / f"{stem}_anim.png", optimize=True)
    print("wrote", len(stems), "strips")


main()
