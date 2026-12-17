#!/usr/bin/env python3
"""Slice the original M2 source sheets into deterministic runtime assets."""

from pathlib import Path
from hashlib import sha256
import json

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
    source = Image.open(SOURCES / "world-knight-walk-v2.png").convert("RGBA")
    if source.size != (1437, 1095):
        raise ValueError(f"Unexpected knight sheet dimensions: {source.size}")
    output = Image.new("RGBA", (8 * 64, 4 * 64))
    for row, (top, bottom) in enumerate([(0, 300), (300, 550), (550, 800), (800, 1095)]):
        for column in range(8):
            cell = crisp_alpha(source.crop((round(column * source.width / 8), top,
                                           round((column + 1) * source.width / 8), bottom)))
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


def make_idle_sheet():
    source = Image.open(SOURCES / "world-knight-idle-v3.png").convert("RGBA")
    if source.size != (1437, 1094):
        raise ValueError(f"Unexpected idle sheet dimensions: {source.size}")
    output = Image.new("RGBA", (4 * 64, 4 * 64))
    for row, (top, bottom) in enumerate([(0, 300), (300, 550), (550, 800), (800, 1094)]):
        for column, (left, right) in enumerate([(0, 380), (380, 700), (700, 1020), (1020, 1437)]):
            cell = crisp_alpha(source.crop((left, top, right, bottom)))
            bounds = cell.getbbox()
            if not bounds:
                raise ValueError(f"Empty idle frame {row}:{column}")
            character = cell.crop(bounds)
            character = character.resize(
                (round(character.width * 0.25), round(character.height * 0.25)),
                Image.Resampling.NEAREST,
            )
            if character.width > 64 or character.height > 56:
                raise ValueError(f"Idle frame {row}:{column} exceeds the 64x64 cell")
            output.alpha_composite(character, (column * 64 + (64 - character.width) // 2, row * 64 + 56 - character.height))
    output.save(OUTPUT / "knight-idle.png")


def make_forage_sheet():
    source = Image.open(SOURCES / "world-knight-forage-v1.png").convert("RGBA")
    if source.size != (1024, 1024):
        raise ValueError(f"Unexpected forage sheet dimensions: {source.size}")
    output = Image.new("RGBA", (4 * 64, 4 * 64))
    for row in range(4):
        for column in range(4):
            cell = crisp_alpha(source.crop((column * 256, row * 256,
                                           (column + 1) * 256, (row + 1) * 256)))
            bounds = cell.getbbox()
            if not bounds:
                raise ValueError(f"Empty forage frame {row}:{column}")
            character = cell.crop(bounds)
            character = character.resize(
                (round(character.width * 0.25), round(character.height * 0.25)),
                Image.Resampling.NEAREST,
            )
            if character.width > 64 or character.height > 56:
                raise ValueError(f"Forage frame {row}:{column} exceeds the 64x64 cell")
            output.alpha_composite(
                character,
                (column * 64 + (64 - character.width) // 2, row * 64 + 56 - character.height),
            )
    output.save(OUTPUT / "knight-forage.png")


def make_fishing_sheet():
    source = Image.open(SOURCES / "world-knight-fishing-v2.png").convert("RGBA")
    if source.size != (1254, 1254):
        raise ValueError(f"Unexpected fishing sheet dimensions: {source.size}")
    output = Image.new("RGBA", (4 * 96, 4 * 96))
    for row, (top, bottom) in enumerate([(0, 313), (313, 600), (600, 900), (900, 1254)]):
        for column in range(4):
            cell = crisp_alpha(source.crop((round(column * source.width / 4), top,
                                           round((column + 1) * source.width / 4), bottom)))
            if row == 1:
                cell = ImageOps.mirror(cell)
            blue = Image.new("L", cell.size)
            pixels = cell.tobytes()
            blue.putdata([255 if a and b > 80 and b > r * 1.4 and b > g * 1.15 else 0
                          for r, g, b, a in zip(pixels[0::4], pixels[1::4], pixels[2::4], pixels[3::4])])
            character = blue.getbbox()
            bounds = cell.getbbox()
            if not character or not bounds:
                raise ValueError(f"Empty fishing frame {row}:{column}")
            scale = 0.25
            x = 48 - round((character[0] + character[2]) * scale / 2)
            y = 88 - round(bounds[3] * scale)
            if (x + bounds[0] * scale < 0 or y + bounds[1] * scale < 0 or
                    x + bounds[2] * scale > 96 or y + bounds[3] * scale > 96):
                raise ValueError(f"Fishing frame {row}:{column} exceeds the 96x96 cell")
            frame = cell.resize((round(cell.width * scale), round(cell.height * scale)), Image.Resampling.NEAREST)
            output.alpha_composite(frame, (column * 96 + x, row * 96 + y))
    output.save(OUTPUT / "knight-fishing.png")


def make_fishing_effects():
    source = Image.open(SOURCES / "world-fishing-effects-v1.png").convert("RGBA")
    if source.size != (1024, 1024):
        raise ValueError(f"Unexpected fishing effects sheet dimensions: {source.size}")
    output = Image.new("RGBA", (4 * 64, 4 * 64))
    for row in range(4):
        for column in range(4):
            cell = crisp_alpha(source.crop((column * 256, row * 256,
                                           (column + 1) * 256, (row + 1) * 256)))
            bounds = cell.getbbox()
            if not bounds:
                raise ValueError(f"Empty fishing effect frame {row}:{column}")
            effect = cell.crop(bounds)
            effect.thumbnail((48, 48), Image.Resampling.NEAREST)
            output.alpha_composite(
                effect,
                (column * 64 + (64 - effect.width) // 2, row * 64 + (64 - effect.height) // 2),
            )
    output.save(OUTPUT / "fishing-effects.png")


def make_herb_pickup():
    source = Image.open(SOURCES / "world-herb-pickup-v1.png").convert("RGBA")
    if source.size != (1024, 1024):
        raise ValueError(f"Unexpected herb pickup source dimensions: {source.size}")
    herb = crisp_alpha(source)
    bounds = herb.getbbox()
    if not bounds:
        raise ValueError("Empty herb pickup source")
    herb = herb.crop(bounds)
    herb.thumbnail((28, 28), Image.Resampling.NEAREST)
    output = Image.new("RGBA", (32, 32))
    output.alpha_composite(herb, ((32 - herb.width) // 2, 30 - herb.height))
    output.save(OUTPUT / "herb-pickup.png")


def practice_figures(source):
    if source.size != (1536, 1024):
        raise ValueError(f"Unexpected practice sheet dimensions: {source.size}")
    # Weapons cross equal cell boundaries; extract connected silhouettes instead.
    width, height = source.size
    mask = bytearray(source.getchannel("A").tobytes())
    figures = []
    for index in range(len(mask)):
        if not mask[index]:
            continue
        stack, points = [index], []
        mask[index] = 0
        while stack:
            point = stack.pop()
            points.append(point)
            x, y = point % width, point // width
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    a, b = x + dx, y + dy
                    if 0 <= a < width and 0 <= b < height and mask[b * width + a]:
                        mask[b * width + a] = 0
                        stack.append(b * width + a)
        if len(points) > 1000:
            figures.append(points)
    if len(figures) != 12:
        raise ValueError(f"Expected 12 practice silhouettes, got {len(figures)}")
    figures.sort(key=lambda points: (max(points) // width // 512, min(p % width for p in points)))
    return figures


def make_practice_sheet():
    output = Image.new("RGBA", (6 * 96, 8 * 96))
    for direction, name, anchors, baselines, scale in [
        (2, "world-knight-practice-v1", [112, 390, 630, 857, 1110, 1375], [439, 879], 0.18),
        (0, "world-knight-practice-down-v1", [124, 395, 644, 890, 1144, 1409], [445, 892], 0.16),
        (3, "world-knight-practice-up-v1", [124, 399, 635, 864, 1135, 1380], [469, 915], 0.17),
    ]:
        source = crisp_alpha(Image.open(SOURCES / f"{name}.png"))
        for index, points in enumerate(practice_figures(source)):
            row, column = divmod(index, 6)
            left, top = min(p % source.width for p in points), min(p // source.width for p in points)
            right, bottom = max(p % source.width for p in points) + 1, max(p // source.width for p in points) + 1
            figure = source.crop((left, top, right, bottom))
            figure = figure.resize((round(figure.width * scale), round(figure.height * scale)), Image.Resampling.NEAREST)
            x = 48 + round((left - anchors[column]) * scale)
            y = 80 + round((top - baselines[row]) * scale)
            if x < 0 or y < 0 or x + figure.width > 96 or y + figure.height > 96:
                raise ValueError(f"Practice frame clips at {name} {row}:{column}")
            cell = Image.new("RGBA", (96, 96))
            cell.alpha_composite(figure, (x, y))
            output.alpha_composite(cell, (column * 96, (row * 4 + direction) * 96))
            if direction == 2:
                output.alpha_composite(ImageOps.mirror(cell), (column * 96, (row * 4 + 1) * 96))
    output.save(OUTPUT / "knight-practice.png")


def make_ground():
    source = Image.open(SOURCES / "world-ground-v2.png").convert("RGB")
    if source.size != (1774, 887):
        raise ValueError(f"Unexpected ground sheet dimensions: {source.size}")
    for name, left in [("grass", 0), ("path", 887)]:
        quadrant = source.crop((left, 0, left + 887, 887)).resize((96, 96), Image.Resampling.NEAREST)
        texture = Image.new("RGB", (192, 192))
        texture.paste(quadrant, (0, 0))
        texture.paste(ImageOps.mirror(quadrant), (96, 0))
        texture.paste(ImageOps.flip(quadrant), (0, 96))
        texture.paste(ImageOps.flip(ImageOps.mirror(quadrant)), (96, 96))
        texture.save(OUTPUT / f"{name}.png")
        if name != "path":
            continue
        edges = Image.new("RGBA", (192, 192))
        for mask in range(16):
            cell = texture.crop(((mask % 4) * 48, (mask // 4) * 48,
                                 (mask % 4 + 1) * 48, (mask // 4 + 1) * 48)).convert("RGBA")
            for y in range(48):
                for x in range(48):
                    distances = [y if mask & 1 else 48, 47 - x if mask & 2 else 48,
                                 47 - y if mask & 4 else 48, x if mask & 8 else 48]
                    # A deterministic ragged fringe, not a transparent rectangular border.
                    if min(distances) < 1 + (x * 7 + y * 11) % 4:
                        cell.putpixel((x, y), (0, 0, 0, 0))
            edges.alpha_composite(cell, ((mask % 4) * 48, (mask // 4) * 48))
        edges.save(OUTPUT / "path-edges.png")


def make_tiles():
    source = Image.open(SOURCES / "world-forest-tiles-v1.png").convert("RGBA")
    if source.size != (1254, 1254):
        raise ValueError(f"Unexpected terrain sheet dimensions: {source.size}")
    # Mirror the interior quadrant so opposing edges meet without visible seams.
    for name, box in {"water": (24, 650, 285, 910)}.items():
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
        "stump": (625, 925, 938, 1254),
    }.items():
        cell = crisp_alpha(source.crop(box), 160)
        bounds = cell.getbbox()
        if not bounds:
            raise ValueError(f"Empty tree source: {name}")
        tree = cell.crop(bounds)
        tree.thumbnail((44, 40) if name == "stump" else (108, 144), Image.Resampling.NEAREST)
        out = Image.new("RGBA", (112, 144))
        out.alpha_composite(tree, ((112 - tree.width) // 2, 144 - tree.height))
        out.save(OUTPUT / f"{name}.png")


def make_tree_harvest():
    source = Image.open(SOURCES / "world-tree-harvest-v1.png").convert("RGBA")
    if source.size != (1536, 1024):
        raise ValueError(f"Unexpected tree harvest sheet dimensions: {source.size}")
    for row, kind in enumerate(("oak", "pine")):
        for column, state in enumerate(("damaged-1", "damaged-2", "fall-1", "fall-2")):
            cell = crisp_alpha(source.crop((column * 384, row * 512,
                                           (column + 1) * 384, (row + 1) * 512)))
            bounds = cell.getbbox()
            if not bounds:
                raise ValueError(f"Empty {kind} {state} tree frame")
            tree = cell.crop(bounds)
            tree.thumbnail((108, 116) if kind == "oak" else (108, 144), Image.Resampling.NEAREST)
            output = Image.new("RGBA", (112, 144))
            output.alpha_composite(tree, ((112 - tree.width) // 2, 144 - tree.height))
            output.save(OUTPUT / f"{kind}-{state}.png")


def make_shore():
    source = Image.open(SOURCES / "world-pond-shore-v1.png").convert("RGB")
    if source.size != (1774, 887):
        raise ValueError(f"Unexpected shoreline source dimensions: {source.size}")
    patch = source.crop((400, 0, 1287, 887)).resize((96, 96), Image.Resampling.NEAREST)
    tile = Image.new("RGB", (192, 192))
    tile.paste(patch, (0, 0))
    tile.paste(ImageOps.mirror(patch), (96, 0))
    tile.paste(ImageOps.flip(patch), (0, 96))
    tile.paste(ImageOps.flip(ImageOps.mirror(patch)), (96, 96))
    tile.save(OUTPUT / "shore.png")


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
    dummy = crisp_alpha(Image.open(SOURCES / "world-training-dummy-v1.png"))
    bounds = dummy.getbbox()
    if not bounds:
        raise ValueError("Empty training dummy source")
    dummy = dummy.crop(bounds)
    dummy.thumbnail((48, 72), Image.Resampling.NEAREST)
    output = Image.new("RGBA", (48, 72))
    output.alpha_composite(dummy, ((48 - dummy.width) // 2, 72 - dummy.height))
    output.save(OUTPUT / "dummy.png")


def make_chest():
    source = crisp_alpha(Image.open(SOURCES / "world-camp-chest-v1.png"))
    if source.size != (1254, 1254):
        raise ValueError(f"Unexpected chest source dimensions: {source.size}")
    bounds = source.getbbox()
    if not bounds or bounds[0] == 0 or bounds[1] == 0 or bounds[2] == source.width or bounds[3] == source.height:
        raise ValueError("Chest source is empty or clipped")
    chest = source.crop(bounds)
    chest.thumbnail((38, 38), Image.Resampling.NEAREST)
    output = Image.new("RGBA", (48, 48))
    output.alpha_composite(chest, ((48 - chest.width) // 2, 48 - chest.height))
    output.save(OUTPUT / "chest.png")


if __name__ == "__main__":
    make_walk_sheet()
    make_idle_sheet()
    make_forage_sheet()
    make_fishing_sheet()
    make_fishing_effects()
    make_herb_pickup()
    make_practice_sheet()
    make_ground()
    make_tiles()
    make_tree_harvest()
    make_shore()
    make_camp_props()
    make_chest()
    versions = {path.stem: sha256(path.read_bytes()).hexdigest()[:16] for path in sorted(OUTPUT.glob("*.png"))}
    (ROOT / "data" / "world-art.json").write_text(json.dumps(versions, indent=2) + "\n")
