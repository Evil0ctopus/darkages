#!/usr/bin/env python3
"""Slice the original M2 source sheets into deterministic runtime assets."""

from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SOURCES = ROOT / "art" / "sprites"
OUTPUT = ROOT / "public" / "world"
OUTPUT.mkdir(parents=True, exist_ok=True)


def crisp_alpha(image, threshold=180):
    image = image.convert("RGBA")
    image.putalpha(image.getchannel("A").point(lambda value: 255 if value >= threshold else 0))
    return image


def make_walk_sheet():
    source = Image.open(SOURCES / "world-knight-walk-v1.png").convert("RGBA")
    if source.size != (1536, 1024):
        raise ValueError(f"Unexpected knight sheet dimensions: {source.size}")
    output = Image.new("RGBA", (6 * 64, 4 * 64))
    for row in range(4):
        for column in range(6):
            cell = crisp_alpha(source.crop((column * 256, row * 256, (column + 1) * 256, (row + 1) * 256)))
            bounds = cell.getbbox()
            if not bounds:
                raise ValueError(f"Empty knight frame {row}:{column}")
            character = cell.crop(bounds)
            character = character.resize(
                (round(character.width * 0.25), round(character.height * 0.25)),
                Image.Resampling.NEAREST,
            )
            if character.width > 64 or character.height > 56:
                raise ValueError(f"Knight frame {row}:{column} exceeds the 64x64 cell")
            output.alpha_composite(character, (column * 64 + (64 - character.width) // 2, row * 64 + 56 - character.height))
    output.save(OUTPUT / "knight-walk.png")


def make_tiles():
    source = Image.open(SOURCES / "world-forest-tiles-v1.png").convert("RGBA")
    if source.size != (1254, 1254):
        raise ValueError(f"Unexpected terrain sheet dimensions: {source.size}")
    # Mirror the interior quadrant so opposing edges meet without visible seams.
    for name, box in {
        "grass": (24, 24, 285, 285),
        "path": (410, 390, 530, 510),
        "water": (24, 650, 285, 910),
    }.items():
        quadrant = source.crop(box).convert("RGB").resize((96, 96), Image.Resampling.NEAREST)
        tile = Image.new("RGB", (192, 192))
        tile.paste(quadrant, (0, 0))
        tile.paste(ImageOps.mirror(quadrant), (96, 0))
        tile.paste(ImageOps.flip(quadrant), (0, 96))
        tile.paste(ImageOps.flip(ImageOps.mirror(quadrant)), (96, 96))
        tile.save(OUTPUT / f"{name}.png")
    for name, box in {
        "oak": (0, 925, 312, 1254),
        "pine": (312, 925, 625, 1254),
    }.items():
        cell = crisp_alpha(source.crop(box), 160)
        bounds = cell.getbbox()
        if not bounds:
            raise ValueError(f"Empty tree source: {name}")
        tree = cell.crop(bounds)
        tree.thumbnail((108, 144), Image.Resampling.NEAREST)
        out = Image.new("RGBA", (112, 144))
        out.alpha_composite(tree, ((112 - tree.width) // 2, 144 - tree.height))
        out.save(OUTPUT / f"{name}.png")


def make_camp_props():
    source = Image.open(SOURCES / "world-camp-props-v1.png").convert("RGBA")
    if source.size != (1254, 1254):
        raise ValueError(f"Unexpected camp sheet dimensions: {source.size}")
    for name, column, row, size in [
        ("tent", 0, 0, (112, 112)),
        ("campfire", 1, 0, (48, 48)),
        ("signpost", 0, 1, (48, 80)),
        ("flowers", 1, 1, (48, 48)),
    ]:
        cell = crisp_alpha(source.crop((column * 627, row * 627, (column + 1) * 627, (row + 1) * 627)))
        bounds = cell.getbbox()
        if not bounds:
            raise ValueError(f"Empty camp prop source: {name}")
        prop = cell.crop(bounds)
        prop.thumbnail(size, Image.Resampling.NEAREST)
        output = Image.new("RGBA", size)
        output.alpha_composite(prop, ((size[0] - prop.width) // 2, size[1] - prop.height))
        output.save(OUTPUT / f"{name}.png")


if __name__ == "__main__":
    make_walk_sheet()
    make_tiles()
    make_camp_props()
