# World overhaul art manifest

Status at M0: requirements only. No new artwork has been generated, integrated or
approved. Existing art and derived eight-frame strips remain legacy assets, not
proof that the directional animation requirements below are complete.

## Production contract

Follow `art/README.md`: repository style references -> original generated source
sheet -> versioned file in `art/sprites/` or `art/concepts/` -> reproducible slicing
tool -> runtime atlas/assets under `public/` -> provenance in `art/LICENSES.md`.
Do not overwrite historical sources or hand-edit generated runtime outputs.

M1 must define the shared format and, after readability testing, fix and record
the concrete values needed for the initial M2 sheets:

- Logical terrain tile size, character frame size and pixel scale; camera zoom.
- Sheet row/column order, exact cell dimensions, transparent padding and foot anchor.
- Direction order (down, left, right, up), animation names, frame counts and timing
  for those sheets.
- Collider footprint separate from the visible sprite and depth-sorting anchors
  for those sheets.

The shared format must also support placement footprints, rotated footprints,
entry points and event frames. Define concrete values for each later sheet before
its generation, including tool contact, weapon impact, projectile release and
completion events where applicable. These are deliberately not invented
measurements: prototype readability first.

## First-slice asset batches

| ID | Assets and required states | Needed by | Status |
|---|---|---|---|
| A1 | Knight: four-direction idle/walk (M2); chop, forage, cast/wait/reel/catch (M3); basic attack, block, dodge, ability, hurt and defeat (M5) | M2/M3/M5 | Planned |
| A2 | Forest/camp tiles: seamless ground, paths and edges, water/shore transitions; animated water; tree/rock/foliage props with depth anchors | M2 | Planned |
| A3 | Oak: intact, damaged, falling and stump; forage: available/picked; wood chips, pickups and regeneration transition | M3 | Planned |
| A4 | Rod, line, bobber and bite/splash/catch effects; original first fish and catch display | M3 | Planned |
| A5 | Tent, chest open/closed, campfire idle/working, workbench idle/working; fence, path, lamp and flower decoration set | M4 | Planned |
| A6 | White Healer: four-direction idle/walk, attack, heal/cast, hurt and defeat | M5 | Planned |
| A7 | Slime and wolf: directional movement, attack wind-up/impact/recovery, hurt and defeat | M5 | Planned |
| A8 | Knight ability and healer spell effects, attack warnings, block/impact/heal effects and combat UI indicators | M5 | Planned |
| A9 | Furnace, anvil, kitchen and alchemy bench with idle/working states and supported rotations | After M6 user approval | Deferred |

Prove M4 queue behavior with the A5 campfire or workbench, not advanced stations.
All characters must stay consistent with existing Darkages silhouettes and palette.
Use original art, not Stardew Valley screenshots/sprites as generation references.
Two-frame flips or whole-sprite bobs alone do not satisfy walking/tool/attack states.
Environmental motion may be procedural where that is appropriate.

## Required record for each generated sheet

Append an entry here when a sheet is actually produced:

- Asset ID, version, source path and exact generation prompt.
- Repository reference image paths and generation tool/model when available.
- Layout, frame dimensions/counts, origin, timing and event frames.
- Slice/build command, output paths and metadata/collision definitions.
- Checks: transparency, no clipping/drift, seamless tiles, directional consistency,
  readable scale on desktop/mobile and correct runtime animation.
- Separate statuses: generated / integrated / verified / user-approved.
- Related issue, commit/PR and provenance row.

Preserve rejected versions with a brief reason; never mark an asset approved
without actual user approval. Existing generation prompts are not recoverable
from the repository, so record every new prompt at generation time.
