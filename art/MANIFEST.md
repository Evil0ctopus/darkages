# World overhaul art manifest

Status at M2: a generated directional walk sheet, basic environment and camp props
are integrated in the experimental preview. None is user-approved. Both separately
generated idle sheets were rejected; stationary characters use a static walk frame.
Existing derived eight-frame battle strips remain legacy assets, not proof that
the other action animations below are complete.

## Production contract

Follow `art/README.md`: repository style references -> original generated source
sheet -> versioned file in `art/sprites/` or `art/concepts/` -> reproducible slicing
tool -> runtime atlas/assets under `public/` -> provenance in `art/LICENSES.md`.
Do not overwrite historical sources or hand-edit generated runtime outputs.

Before the first animation batch, M1 must fix and record:

- Logical terrain tile size, character frame size and pixel scale; camera zoom.
- Sheet row/column order, exact cell dimensions, transparent padding and foot anchor.
- Direction order (down, left, right, up), animation names, frame counts and timing.
- Collider/placement footprint separate from the visible sprite, including rotated
  footprints, entry points and depth-sorting anchors.
- Event frames for tool contact, weapon impact, projectile release and completion.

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

## First-slice asset batches

| ID | Assets and required states | Needed by | Status |
|---|---|---|---|
| A1 | Knight: four-direction idle/walk, chop, forage, cast/wait/reel/catch, basic attack, block, dodge, ability, hurt and defeat | M2/M3/M5 | Walk generated/integrated; idle rejected; other actions planned; user approval pending |
| A2 | Forest/camp tiles: seamless ground, paths and edges, water/shore transitions; animated water; tree/rock/foliage props with depth anchors | M2 | Basic terrain, trees and camp props generated/integrated; shoreline, path edges and user approval pending |
| A3 | Oak: intact, damaged, falling and stump; forage: available/picked; wood chips, pickups and regeneration transition | M3 | Planned |
| A4 | Rod, line, bobber and bite/splash/catch effects; original first fish and catch display | M3 | Planned |
| A5 | Tent, chest open/closed, campfire idle/working, workbench idle/working; fence, path, lamp and flower decoration set | M4 | Planned |
| A6 | White Healer: four-direction idle/walk, attack, heal/cast, hurt and defeat | M5 | Planned |
| A7 | Slime and wolf: directional movement, attack wind-up/impact/recovery, hurt and defeat | M5 | Planned |
| A8 | Knight ability and healer spell effects, attack warnings, block/impact/heal effects and combat UI indicators | M5 | Planned |
| A9 | Furnace, anvil, kitchen and alchemy bench with idle/working states and supported rotations | After M6 unless needed to prove queue behavior | Deferred |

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

## M2 generated sheet records

### A1 walking v1

- Source: `art/sprites/world-knight-walk-v1.png`; reference:
  `public/sprites/knight_front.png`. Generated with the image-generation tool;
  its underlying model was not disclosed.
- Exact prompt: “Create an ORIGINAL pixel-art sprite sheet for the browser game
  Darkages. Use the supplied Darkages knight sprite only as a character/palette
  reference. The same small blue-and-gold armored knight throughout, simplified
  for a top-down 2D RPG. Transparent background. A precisely aligned 6 columns
  by 4 rows grid, 24 distinct walk animation frames, one character centered per
  cell with equal generous padding. Each row is one consistent viewing direction:
  front/down, left, right, back/up. Each row contains six successive walking poses
  with visibly alternating legs and arms in a natural looping gait; preserve helmet,
  proportions, feet position and palette consistently across frames. No weapon,
  no shield, no overlap between cells, no captions or separators, no perspective
  scene, no shadows outside each cell. Crisp deliberately pixelated edges. This is
  a raw source sheet for slicing; not a mockup.”
- Source grid 1536x1024, cells 256x256. `python3 tools/slice_world_art.py`
  thresholds alpha, anchors each frame to foot y=56 and produces
  `public/world/knight-walk.png` (384x256, 64x64 cells, six frames per row,
  down/left/right/up). Walking frame duration 100ms; reduced motion uses frame 0.
  Collision footprint is 20x20 around the foot anchor. The legacy action probe
  remains a placeholder; no tool/combat animation is claimed.
- Status: generated and integrated; frame layout/transparency and desktop/mobile
  rendering checked; user approval pending. Static first frame is used for idle.

### A2 environment v1

- Source: `art/sprites/world-forest-tiles-v1.png`; reference:
  `public/tiles/forest_a.png`. Generated with the image-generation tool; its
  underlying model was not disclosed.
- Exact prompt: “Create an ORIGINAL pixel art tileset source sheet for the browser
  RPG Darkages, inspired by the colors and chunky outlines in the supplied existing
  forest tile only. Top-down adventure game environment, overhead orthographic
  viewpoint. Arrange 16 isolated square tile designs in a precise 4 columns by 4
  rows equal grid filling the entire image: rows 1 and 2 seamless repeatable grass
  variations, earthy footpath center and path edge; row 3 seamless water, shoreline,
  flower and moss details; row 4 isolated oak tree, pine tree, stump and rock on
  transparent background. Clearly separated tiles and no text, no characters, no
  borders or labels. Consistent saturated woodland greens, browns and blue, dark
  outlines, crisp pixel art. Grass and water should tile seamlessly when repeated;
  path art should connect. This is a raw source sheet for programmatic slicing,
  not an illustrated landscape.”
- Source is 1254x1254, approximately 4x4. `python3 tools/slice_world_art.py`
  produces mirrored seamless 192x192 grass/path/water patterns (4x4 logical
  48px cells) and transparent 112x144 oak/pine assets. Tree anchors are bottom
  center and render depth follows the trunk; solid footprint is one 48px tile.
  Water scrolls subtly in code and stops under reduced motion.
- Status: generated and integrated; tile-edge and desktop/mobile checks performed;
  user approval pending. Path edges and shoreline transitions have not been built;
  the pond uses rectangular water, and most scenery is still sparse.

### A1 idle attempt v1 — rejected

- Source: `art/sprites/world-knight-idle-rejected-v1.png`; reference:
  `art/sprites/world-knight-walk-v1.png`; generated with the image-generation
  tool (underlying model undisclosed).
- Exact prompt: “Create an ORIGINAL pixel-art 2D RPG character idle animation
  sprite sheet for Darkages, using the supplied image as the ONLY character style
  and design reference. Same small blue-and-gold knight, same proportions,
  colors and helmet, no shield and no weapon. Transparent background. Precisely
  laid-out 4 equal columns and 4 equal rows. Each row is a viewing direction in
  order: front/down, left, right, back/up. Each row has 4 successive idle frames
  of the SAME knight: natural subtle breathing, weight shift or blink, feet firmly
  anchored at the same position; maintain exactly the same character size and head
  silhouette within that direction. All 16 full-body characters are separated,
  centered in their own cell, no overlapping. Crisp chunky pixel-art edges. No
  background, scenery, text, grid, borders, extra objects, shadows outside sprites,
  or dramatic pose changes. Source sheet for programmatic slicing, not a mockup.”
- Result was a 6x4 walking-like sheet rather than 4x4 idle poses. Preserved for
  provenance but rejected, not sliced, not integrated and not approved.

### A1 idle attempt v2 — rejected

- Source: `art/sprites/world-knight-idle-rejected-v2.png`; reference:
  `art/sprites/world-knight-walk-v1.png`; generated with the image-generation
  tool (underlying model undisclosed).
- Exact prompt: “Create an ORIGINAL pixel-art animation source sheet for Darkages.
  Use the supplied Darkages knight sheet as character design and palette reference,
  not as a layout template. Exactly FOUR columns by FOUR rows, 16 separated full-body
  sprites on transparent background. Row order front, left, right, back. Each row
  depicts the SAME standing knight with feet together, firmly planted, at the same
  fixed position and size in every frame. Show only subtle breathing and a blink;
  absolutely NO walking, stepping, stride, swinging legs, weapon, shield, or changing
  direction within a row. Precise evenly spaced grid, substantial padding, consistent
  blue-and-gold armor, crisp chunky pixel-art. No text, gridlines, scenery, or extra
  characters. Source sheet for programmatic slicing, not a mockup.”
- Result: five uneven columns, inconsistent directions and visible background/glow
  contamination. Preserved, but not sliced, integrated or approved.

### Camp props v1

- Source: `art/sprites/world-camp-props-v1.png`; reference:
  `art/sprites/world-forest-tiles-v1.png`; generated with the image-generation tool
  (underlying model undisclosed).
- Exact prompt: “Generate an ORIGINAL pixel-art source sheet for Darkages camp scenery,
  using the supplied forest tile sheet only as a color and visual-style reference.
  Transparent background, exactly four large separated objects in a 2 by 2 grid,
  centered in their cells: top left a simple canvas wilderness tent with wooden
  supports; top right an unlit stone campfire ring with stacked firewood; bottom left
  a small wooden trail signpost; bottom right a cluster of woodland wildflowers.
  Top-down adventure game perspective, chunky pixels, dark outlines, warm earth and
  woodland colors, no people, no text, no ground or scenery background, no gridlines
  or shadows outside each object. These are isolated objects for programmatic slicing,
  not a scene.”
- Source grid 1254x1254, cells 627x627. `python3 tools/slice_world_art.py`
  produces `public/world/tent.png` (112x112), `campfire.png` (48x48),
  `signpost.png` (48x80), and `flowers.png` (48x48), bottom-center anchored.
  Tent collision is 2x1 tiles; fire and sign are 1x1; flowers are decorative.
  These are fixed scenery, not placeable or functioning stations.
- Status: generated and integrated; user approval pending. Shoreline and path
  transitions remain unfinished.
