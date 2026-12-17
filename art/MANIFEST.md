# World overhaul art manifest

Status at M1: requirements only. No new artwork has been generated, integrated or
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

### Measured foundation baseline

The M1 sandbox was inspected at 1365x900 and 390x844. Its 1:1 camera uses 48px
terrain tiles and a character displayed at 64x64px, anchored at (32,56). Canvas
viewports measured 1365x701 and 390x561 respectively; the character remains readable.
The proving ground is 4608x3456px, not a single-screen board.

Use this baseline for the first A1/A2 generation batch:

- Terrain source cells: 48x48px. Character cells: 64x64px, transparent, foot anchor
  (32,56), 10px half-width/height collision footprint centered on the foot anchor.
- Camera zoom 1, nearest-neighbor pixel rendering; no smooth asset rescaling.
- One sheet per character/clip, four rows ordered down, left, right, up; frames
  left to right with consistent transparent padding.
- Idle: four frames at 150ms each. Walk: six frames at 100ms each. Do not manufacture
  those states by transforming a standing sprite.
- Initial tool/action contract: eight frames at 100ms, contact at the start of
  zero-based frame 4 (400ms), completion at 800ms. Actions can be cancelled by
  discarding their elapsed state; modal/blur interruption cancels the current probe.
- Future spell/projectile releases and object rotations need their own explicit
  metadata before production. M3/M5 may version action timing after playtesting;
  the animation-event contract must remain independent of renderer frame rate.

The legacy Knight front/back images and eight-frame strip are scaled placeholders
in M1, not production A1 animation. Source sheets remain untouched. Asset and
collision metadata must accompany A1/A2 generation and replace these assumptions
explicitly if the first production batch reveals readability problems.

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
