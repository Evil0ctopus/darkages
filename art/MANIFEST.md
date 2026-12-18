# World overhaul art manifest

Chest playtest: the user rejected the procedural placeholder and found the first
generated chest angled. A front-facing generated revision replaces it; user
review is pending. An open-chest state and other A5 art remain to be produced.

M5 combat vertical slice reuses existing Knight, White Healer, Slime and Wolf
runtime art. It does not add or complete bespoke combat animation sheets.
Attack, ability, dodge, hurt, heal and defeat polish remains planned A1/A6/A7/A8
work; approval of the combat feel is pending.

First M4 building slice: placed tents and campfires reuse the existing versioned
M2 camp-prop assets. That slice introduced no new A5 artwork; placed campfires are
decorative, not functioning production stations. User approval of this placement
slice is pending.

Legacy battle presentation update (2026-12-17): the user approved shared procedural
SVG effects and sequenced playback for existing battles. Original SVG geometry is
in `src/battleAnimation.js`, with provenance in `art/LICENSES.md`. No character
source sheets or runtime atlases changed. Distinct multi-frame character poses and
unique skill effects are deferred; this does not complete the M5 world-combat slice.

Status at M2/M3: eight-frame directional walking, four-direction idle, finer
grass/dirt, path edges, pond banks, camp props and axe/sword clips are integrated.
The user approved the idle and pond shoreline art in the Dec 17 playtest; camp prop
approval remains pending. Both earlier idle sheets remain rejected. M3 tree chopping
uses the source-sheet stump and generated oak/pine damage and fall frames; tree art
has not yet been approved by the user. Four-direction forage/fishing action sheets,
a dedicated herb pickup, and fishing water-effect atlas are generated and integrated,
pending user playtest approval. The user said the corrected stump and camp prop
proportions look good; this does not approve the remaining artwork or fishing feel.
The user reported that the first fishing character looked different from the other
animations; a replacement using the approved character as reference is integrated
and the user likes it for now, with further refinement possible later.
Existing derived eight-frame battle strips remain legacy assets, not proof that
the other action animations below are complete.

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
- Idle uses four frames at 300ms with a reverse return for a relaxed loop. Walk initially used six frames at 100ms;
  v2 below supersedes that with eight poses per 96px traveled. Do not manufacture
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
| A1 | Knight: four-direction idle/walk (M2); chop, forage, cast/wait/reel/catch (M3); basic attack, block, dodge, ability, hurt and defeat (M5) | M2/M3/M5 | v2 walk, v3 idle and four-direction chop/attack integrated; idle approved and fishing v2 liked for now; forage pending user playtest; combat actions remain planned |
| A2 | Forest/camp tiles: seamless ground, paths and edges, water/shore transitions; animated water; tree/rock/foliage props with depth anchors | M2 | Grass/dirt/path edges, trees, camp props and textured pond shorelines integrated; shoreline user-approved, camp props pending |
| A3 | Oak: intact, damaged, falling and stump; forage: available/picked; wood chips, pickups and regeneration transition | M3 | Existing stump, generated oak/pine damage/fall states, and chopping/wood-chip effects integrated; herb pickup and forage poses integrated; pending user playtest |
| A4 | Rod, line, bobber and bite/splash/catch effects; original first fish and catch display | M3 | Fishing poses with rod, line/bobber and generated waiting/bite/hook/catch water effects integrated with catch text; pending user playtest |
| A5 | Tent, chest open/closed, campfire idle/working, workbench idle/working; fence, path, lamp and flower decoration set | M4 | Closed chest generated and integrated, user review pending; other states planned |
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

## M2 generated sheet records

### A1 walking v1 (superseded runtime)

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
  originally thresholded alpha, anchored each frame to foot y=56 and produced
  `public/world/knight-walk.png` (384x256, 64x64 cells, six frames per row,
  down/left/right/up). Walking frame duration 100ms; reduced motion uses frame 0.
  Collision footprint is 20x20 around the foot anchor. The legacy action probe
  remains a placeholder; no tool/combat animation is claimed.
- Status: generated and previously integrated; superseded by v2 after user feedback
  about walking quality. Raw source retained; not user-approved.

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
- Status: water/trees remain integrated; grass/path superseded by v2 after user
  feedback that details looked plain and oversized. The pond still uses rectangular
  water. None of these assets is user-approved.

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
- Status: generated and integrated; user approval pending. Shoreline transitions
  remain unfinished.

### A5 closed camp chest v1

- Source: `art/sprites/world-camp-chest-v1.png`; reference:
  `art/sprites/world-camp-props-v1.png`; generated with the image-generation tool
  (underlying model undisclosed).
- Exact prompt: “Create an ORIGINAL pixel-art source image for a Darkages camp storage chest, using the supplied Darkages camp-prop sheet strictly as the visual-style, camera-angle, palette and pixel-density reference. Make one small closed wooden chest suitable for a top-down adventure game's camp, with warm wood planks, dark chunky outlines and restrained iron fittings, matching the existing tent, campfire and sign. Show the top and front in the same three-quarter overhead perspective as the reference. The chest must read clearly at approximately 32–40 pixels wide in a 48 by 48 pixel game tile. Place one complete isolated chest in the center with generous transparent padding on every side, with a transparent background. No text, lettering, grid, extra objects, characters, ground, scenery, cast shadow beyond the chest, or user interface. This is source artwork for a reproducible sprite extraction pipeline, not a mockup.”
- Source image 1254x1254, one closed chest. `python3 tools/slice_world_art.py`
  thresholds alpha at 180, crops its bounds, scales to fit 38x38 with nearest
  neighbor, and bottom-centers it in `public/world/chest.png` (48x48). Runtime
  alpha bounds are (5,13)-(43,48), exclusive right/bottom. The world uses origin
  (0.5, 1), depth at the tile bottom and a separate 1x1 tile collision footprint.
  It is static; no open animation or event frames are claimed.
- Status: generated and formerly integrated; transparency, source padding and
  runtime bounds checked and desktop/phone placement inspected. The user liked
  it better but requested a straight front view, so v2 supersedes it.

### A5 closed camp chest v2

- Source: `art/sprites/world-camp-chest-v2.png`; references:
  `art/sprites/world-camp-chest-v1.png` and `art/sprites/world-camp-props-v1.png`;
  edited with the image-generation tool (underlying model undisclosed).
- Exact prompt: “Edit the FIRST image (the existing original Darkages chest) to make its front face point STRAIGHT toward the player instead of diagonally sideways. Keep the same wooden planks, iron bands, central lock, chunky pixel-art style, outline, colors and overall proportions. Use the SECOND image only as a Darkages camp-art style reference. The chest must be symmetric left-to-right, with horizontal top and bottom edges, vertical left and right edges, a centered lock, and no left or right side face visible. A small evenly visible top surface is fine to match the game's overhead view, but do not rotate, cant, skew or show any corner-forward / three-quarter perspective. Show exactly one complete closed chest, centered with generous transparent padding on all sides, transparent background. No text, grid, other objects, ground, scenery, people, user interface or extended shadows. Create a source image for reproducible slicing into a 48x48 game sprite.”
- Source image 1254x1254, one closed chest. `python3 tools/slice_world_art.py`
  thresholds alpha at 180, crops its bounds, scales to fit 38x38 with nearest
  neighbor, and bottom-centers it in `public/world/chest.png` (48x48). Runtime
  alpha bounds are (5,15)-(43,48), exclusive right/bottom. The world uses origin
  (0.5, 1), depth at the tile bottom and a separate 1x1 tile collision footprint.
  It is static; no open animation or event frames are claimed.
- Status: generated and integrated; transparency, source padding and runtime
  bounds checked. User approval remains pending.

### A1 walking v2

- Source: `art/sprites/world-knight-walk-v2.png`; reference:
  `public/sprites/knight_front.png`; generated with the image-generation tool
  (underlying model undisclosed). Related to M2 / PR #66.
- Exact prompt: “Original Darkages pixel-art ANIMATION production sprite sheet,
  using the supplied knight only as the character design reference. Exactly 8
  columns and 4 rows, 32 distinct poses total, on a perfectly flat pure bright green
  #00FF00 chroma-key background. Each row has EIGHT sequential walking frames of one
  same blue-and-gold knight: row 1 facing down toward viewer, row 2 facing left,
  row 3 facing right, row 4 facing away/up. Within each row maintain identical
  viewing angle, helmet, proportions, size, and ground baseline; animate a complete
  smooth natural walking gait: left contact, left down, left passing, left up,
  right contact, right down, right passing, right up. Clearly alternate legs and
  opposite arms, no weapons or shield. Small readable top-down RPG sprite with
  bold clean pixel edges, not glossy 3D. Exactly eight evenly spaced equal-width
  cells per row, four equally high rows. Full bodies and ample green padding around
  every sprite, no overlap, no shadows, no glow, no text, no lines, no background
  scene. All 32 cells must be occupied by exactly one sprite.”
- Actual source: 1437x1095 RGBA with transparency rather than the requested green.
  Slicer thresholds alpha at 180, uses eight equal-width regions and measured row
  boundaries 0/300/550/800/1095, uniformly scales cropped figures by 0.25, and anchors
  feet at (32,56). Output `public/world/knight-walk.png` is 512x256 (64px cells),
  directions down/left/right/up. Collision and zoom are unchanged.
- Eight frames per 96px of actual travel, not elapsed input time; blocked movement
  does not walk in place. At speed 192px/s a full cycle takes 500ms. Reduced motion
  and stationary poses use frame 0. This is generated frame animation, not a bob.
- Status: generated, integrated and atlas inspected for transparency, framing and
  direction. Gait quality is still subject to the user's next playtest; no claim
  of final realism or user approval.

### A1 practice axe/sword v1

- Source: `art/sprites/world-knight-practice-v1.png`; reference:
  `public/sprites/knight_front.png`; generated with the image-generation tool
  (underlying model undisclosed). M2 animation yard only, not completed M3/M5.
- Exact prompt: “Create an ORIGINAL Darkages pixel-art TOOL AND SWORD ACTION source
  sheet using the reference blue-and-gold knight design. EXACTLY SIX equally spaced
  columns by TWO rows, twelve full-body sprites total, flat pure bright green
  #00FF00 chroma-key background. EVERY sprite faces RIGHT in the same three-quarter
  top-down RPG perspective, same knight size, same planted feet baseline. Row 1:
  SIX consecutive distinct frames of an AXE chopping swing, in order: ready holding
  axe low, torso twists with axe pulled back, axe held high overhead, descending
  swing, axe reaches rightward contact near waist height, follow-through and
  recovery. Row 2: SIX consecutive distinct frames of a SWORD strike, in order:
  ready holding sword, sword drawn back, wind-up raised sword, forward swing, full
  rightward extension at waist-height contact, follow-through recovery. Genuine
  arm/body/weapon articulation, do NOT just translate or rotate the whole knight.
  Entire knight AND entire weapon visible inside each individual generous
  equal-sized cell. No trees, targets, scenery, text, gridlines, glows, shadows or
  effects. Chunky clean pixel art with dark outlines and consistent blue/gold colors.
  This is a precisely laid out raw sprite sheet for slicing, not an illustration.”
- Actual source: 1536x1024 RGBA, two rows of six figures. A translucent background
  and weapon overlap across nominal cells require alpha threshold 180 and connected
  silhouette extraction. Slicer requires exactly 12 large components; source foot
  anchors are x=[112,390,630,857,1110,1375], y=439/879, at uniform scale 0.18.
  Initial output `public/world/knight-practice.png` was 576x192, 96px cells, foot anchor
  (48,80). Character height remains similar to the walk despite larger weapon cells.
- Each row has six generated poses. Playback uses eight 100ms slots with source
  order [0,1,2,5,4,3,0,0]: anticipation, upper forward swing, horizontal contact,
  low recovery, then ready hold. Contact fires once at slot 4 / 400ms; completion
  at 800ms. These are six unique poses, not eight distinct generated frames.
- Initial demo was right-facing only and staged at a safe camp tree/dummy;
  no inventory, XP, health, regeneration or persistent action state is changed.
  Contact tints the target and emits short procedural chips/sparks. Reduced motion
  freezes pose 0 and omits flying particles, but retains text/tint contact feedback.
  Blur, modal, hidden tab and close discard unfinished action/effects.
- Status: original right-facing chop/attack received positive user feedback
  ("animations look good"), but layering and teleporting controls needed changes.
  Expanded views and the replacement hotbar/range interaction below need review.

### A2 ground v2 and path edges

- Source: `art/sprites/world-ground-v2.png`; reference:
  `public/tiles/forest_a.png`; generated with the image-generation tool (underlying
  model undisclosed).
- Exact prompt: “Create an ORIGINAL seamless top-down pixel-art terrain texture
  source sheet for Darkages. Exactly TWO equal square panels side by side: LEFT a
  quiet meadow grass ground, RIGHT a warm compacted-earth walking path. Use the
  supplied Darkages forest tile as palette inspiration only, but MUCH LESS BUSY:
  grass mostly soft medium greens with sparse extremely tiny blade specks, dirt
  mostly muted brown with sparse extremely tiny pebbles. Texture details should be
  very small relative to a 48-pixel-tall game character: no giant leaves, plants,
  flowers, cobbles, rocks, or repeated motifs. Flat overhead ground surfaces only,
  opaque full coverage, subtle varied low-contrast pixel clusters, no perspective,
  no borders, text, objects, shadows or lighting gradients. Source texture sheet
  to resize and make seamless programmatically.”
- Actual source: 1774x887 opaque, two 887px panels. Each is reduced to a 96px
  quadrant and mirrored into a seamless 192px texture. Outputs `grass.png`,
  `path.png`; `path-edges.png` is a 4x4 atlas of 48px cells with 16 exposed-edge
  masks, bit order north/east/south/west. Ragged 1-4px transparent fringes are
  derived deterministically in the slicer, not hand-edited.
- Scene fills the union of path rectangles using the neighbor mask, so
  intersections have no internal transparent borders. Logical tile remains 48px;
  small ground details replace the old large leaves/stones without shrinking
  character readability or changing map/collision dimensions.
- Status: generated/integrated; seam and path-join checks, desktop/mobile scale
  inspection. User approval pending; shorelines remain unfinished.

### Practice dummy v1

- Source: `art/sprites/world-training-dummy-v1.png`; reference:
  `art/sprites/world-camp-props-v1.png`; generated with the image-generation tool
  (underlying model undisclosed).
- Exact prompt: “An ORIGINAL pixel-art wooden training dummy for the Darkages
  top-down RPG. Single isolated full-body object on transparent background: small
  straw-stuffed practice torso with a round burlap head, cloth belt, two short
  horizontal stick arms and a wooden support post with a simple foot. Front view
  in top-down adventure perspective matching the supplied Darkages camp props.
  Warm tan straw, muted red cloth, dark brown wood and bold pixel outlines. Plain
  practice target, no face, no weapons, no blood, no characters, no text, no scenery,
  no glow, no shadow outside object. Generous empty padding. Designed to be
  readable as a 48 by 72 pixel runtime prop.”
- Actual source: 1024x1536 RGBA. Alpha threshold/crop and nearest-neighbor thumbnail
  produce `public/world/dummy.png` (48x72), bottom-center origin, 1x1 collision
  tile at the camp station. No health, loot or enemy AI; impact feedback is temporary.
- Status: generated/integrated; transparency, footprint and runtime scale checked;
  user approval pending.

All current runtime outputs above are rebuilt with `python3 tools/slice_world_art.py`.

### A1 front/back action extensions and cache-safe integration

- Sources: `art/sprites/world-knight-practice-down-v1.png` and
  `art/sprites/world-knight-practice-up-v1.png`. Both reference
  `art/sprites/world-knight-practice-v1.png`; generated with the image-generation
  tool (underlying model undisclosed). No new walking art was needed: every v2
  walk row was inspected and the reported direction glitch was reproduced with
  an old offline-cached six-column atlas.
- Exact down prompt: “Create an ORIGINAL Darkages pixel-art ACTION sprite sheet of
  the same blue-and-gold knight in the reference. EXACTLY 6 columns by 2 rows,
  twelve full-body poses on transparent background. ALL characters face straight
  DOWN toward viewer in the SAME top-down front view, with NO turns to the side.
  Row 1 SIX successive frames of a two-handed AXE swing toward an object BELOW the
  knight: ready, axe drawn back, axe lifted above helmet, descending overhead,
  contact with axe head BELOW/in front of knight near the feet, low follow-through.
  Row 2 same six stages with a SWORD strike toward BELOW the knight: ready, draw
  back, high wind-up, descending, blade contact BELOW/in front near the feet,
  recovery. All figures same proportions and firmly anchored boots, full weapons
  and limbs visible with generous clear padding in every cell. Real articulated
  arm/body/weapon poses, not rotating the whole character. Crisp chunky pixel art,
  dark outlines, original design. No target, no glow, no shadows, no scenery, no
  text or grid lines. Match the reference accepted action style and same armor silhouette.”
- Exact up prompt: “Create an ORIGINAL Darkages pixel-art ACTION sprite sheet of
  the same blue-and-gold knight in the reference. EXACTLY 6 columns by 2 rows,
  twelve full-body poses on transparent background. ALL characters face UP/AWAY
  from viewer: ONLY BACK of helmet, armor and body visible, NO gold face grille
  visible in ANY frame, NEVER turn around or sideways. Fixed top-down back view,
  same planted boots and proportions throughout. Row 1 SIX successive frames of a
  two-handed AXE swing toward an object ABOVE the knight: ready, drawn back, high
  overhead wind-up, descending forward away, contact extended ABOVE the knight,
  follow-through. Row 2 same six stages of a SWORD strike toward ABOVE the knight:
  ready, draw back, high wind-up, descending forward away, full forward/UP contact,
  recovery. Full weapons and bodies visible in individual generous equal-sized
  cells. Genuine articulated poses not whole-character rotations. Crisp chunky
  pixel art, dark outlines, match reference armor palette and accepted action style.
  No target, glow, shadows, text, gridlines or scenery.”
- Both sources are 1536x1024 RGBA with twelve connected figures. The slicer uses
  alpha threshold 180 and connected components; weapons crossing the row divider
  are assigned by the figure's bottom, not its weapon's top. Down source foot x
  anchors: [124,395,644,890,1144,1409], y=445/892, scale 0.16. Up anchors:
  [124,399,635,864,1135,1380], y=469/915, scale 0.17. Both retain output origin (48,80).
- Expanded `public/world/knight-practice.png` is 576x768, six 96px columns and
  eight rows: axe down/left/right/up, sword down/left/right/up. Left mirrors the
  complete articulated right clip, not a standing sprite. Down uses source order
  [0,1,2,3,4,5,0,0]; other directions retain [0,1,2,5,4,3,0,0]. Eight 100ms slots,
  one contact at slot 4; same reduced-motion and cancellation contracts.
- Axe matches nearby oaks/pines; sword matches the practice dummy. Range is 32px
  from the player's foot to the object's collision rectangle. Nearest compatible
  target wins; actions auto-face it without moving the player and temporarily
  render above that target. Idle/walking returns to ordinary world depth sorting.
  Axe contacts now harvest trees with persisted one-log/one-XP rewards; sword
  contact with the dummy remains feedback only. Neither consumes a tool.
- Existing original copper axe/sword item icons are reused in the hotbar.
  `data/world-art.json` contains generated SHA-256 prefixes for all runtime world
  PNGs. Every world request includes its content version; loaded atlas dimensions
  are checked before entry. This avoids an older cached layout being interpreted
  with newer frame indices, without deleting saves or disabling offline caching.
- Status: generated/integrated; new atlas transparency, clipping, anchors and runtime
  views inspected. The user liked the subsequent preview with these controls.

### A1 idle v3 and A2 shoreline v1

- Generated using the image-generation tool (underlying model undisclosed).
  `art/sprites/world-knight-idle-v3.png` references
  `art/sprites/world-knight-walk-v2.png`. Exact prompt: “Create an ORIGINAL Darkages pixel-art animation sprite sheet, using the supplied image as the precise design and style reference for the same blue-and-gold knight. Exactly 4 columns by 4 rows, sixteen separate full-body figures on a genuinely transparent background. Four frames of subtle natural breathing and relaxed weight shift in each row: row 1 all face DOWN/front, row 2 all face LEFT, row 3 all face RIGHT, row 4 all face UP/back. Each row remains the same view throughout; never change direction within a row. Boots stay planted at exactly the same height and position in every frame. The body and arms subtly articulate between frames, but character never walks or changes pose dramatically. Empty hands, no tools, no shadows, no scenery, no text, no borders or grid lines. Equal-size cells with generous transparent padding between figures; no overlaps. Crisp chunky pixel-art, same scale, colors, dark outlines and blue-and-gold armor as reference. Front view shows gold visor, rear shows back of helmet with no visor; side profiles consistent. Each frame must be clearly separated and entire knight visible.”
- The 1437x1094 source is thresholded at alpha 180, cut at x=0/380/700/1020/1437
  and y=0/300/550/800/1094, scaled 0.25 and aligned at (32,56) in 64px cells.
  The resulting 256x256 atlas has four distinct frames per direction; playback
  order 0/1/2/3/2/1 at 300ms, reduced motion uses frame 0. All frames were checked
  for transparency, unclipped bounds and a common foot baseline.
- `art/sprites/world-pond-shore-v1.png` references `art/sprites/world-ground-v2.png`.
  Exact prompt: “Create an ORIGINAL top-down 2D pixel-art game terrain texture for the Darkages world, using the reference for pixel scale, restrained palette and crisp chunky pixel style. A single square seamless repeatable patch of natural pond SHORE: muted warm brown damp soil with subtle small beige sandy flecks and sparse tiny pebbles, flat viewed directly from above. No water, no grass, no outlines around the square, no objects, no characters, no text, no grid, no shadows or lighting gradient. Quiet fine detail at the same scale as the reference ground, not oversized. Make the pattern tileable on all four edges.”
- The 1774x887 source is cropped to a square and mirrored into a 192x192 repeat.
  Both water and the textured bank use the same irregular contour; collision follows
  the outside bank rather than blocking invisible corners. Water animation is unchanged.
- Status: generated and integrated; deterministic slicing and runtime views checked.
  The user approved idle v3 and shore v1 in the Dec 17 playtest.

### A1 forage v1, A1/A4 fishing v1, A3 pickup v1, and A4 effects v1

- Both original 1024x1024 RGBA source sheets were generated with the image-generation
  tool (underlying model undisclosed), with no external image references.
- `art/sprites/world-knight-forage-v1.png` exact prompt: “Create an ORIGINAL
  pixel-art animation source sheet for the browser RPG Darkages. One small blue-and-gold
  armored knight, rounded steel-blue closed helmet with a gold visor, navy tunic,
  gold trim, brown belt and boots, no shield, no weapon. Chunky pixel art, crisp dark
  outlines, saturated but restrained forest-game palette. EXACTLY 4 equal columns by
  4 equal rows, 16 distinct full-body sprites on a genuinely transparent background.
  Fixed grid, no margins, no gutters, no text, no labels, no border, no scenery, no
  shadows. Each cell has the same 64x64 logical character scale and ample clear
  padding; entire character visible and boots aligned to the same foot baseline in
  every cell. Rows strictly face DOWN/front, LEFT, RIGHT, UP/back, with the same
  facing maintained across each row. Each row is a four-frame herb-foraging cycle:
  frame 1 standing alert with empty hands; frame 2 leaning and reaching toward a
  small herb sprig at ground level; frame 3 plucking it with one hand while the
  other steadies the body; frame 4 rising to stand with the herb held briefly. The
  herb is a tiny simple green sprig close to the hand, not a held weapon. Clear
  natural body articulation between frames, planted feet, readable silhouette,
  consistent armor and proportions. No extra characters or objects. Clean pixel-art
  sprite-sheet production, not a mockup.”
- `art/sprites/world-knight-fishing-v1.png` exact prompt: “Create an ORIGINAL
  pixel-art animation source sheet for the browser RPG Darkages. One small blue-and-gold
  armored knight, rounded steel-blue closed helmet with gold visor, navy tunic, gold
  trim, brown belt and boots, no shield. The character is consistent across the whole
  sheet. Chunky pixel art, crisp dark outlines, saturated but restrained forest-game
  palette. EXACTLY 4 equal columns by 4 equal rows, 16 distinct full-body sprites on
  a genuinely transparent background. Fixed grid, no margins, no gutters, no text,
  no labels, no border, no scenery, no shadows. Each cell has the same 64x64 logical
  character scale and clear padding; entire character and fishing rod visible and
  boots align to one fixed foot baseline. Rows strictly face DOWN/front, LEFT, RIGHT,
  UP/back, with each direction maintained for all four poses in that row. The four
  columns are fishing action poses in order: (1) ready, standing with a simple slim
  brown fishing rod in one hand angled toward the direction faced; (2) casting,
  twisting and raising the rod back with the line following the rod; (3) waiting,
  planted stance holding the rod forward with a very thin curved line extending from
  its tip; (4) reeling in a small original silver-green minnow at the end of the line,
  leaning back slightly while pulling the rod. Rod, thin line and minnow must stay
  within the same cell. The rod must be clearly visible, simple and slender, not a
  spear or weapon. Natural body articulation, readable silhouette, consistent armor
  and proportions. No extra characters or objects. Clean pixel-art sprite-sheet
  production, not a mockup.”
- `tools/slice_world_art.py` thresholds source alpha at 180 and crops exact 256px
  cells. Forage is scaled 0.25 into a 256x256 64px atlas with a shared foot baseline.
  Fishing v1 originally used the largest connected silhouette to align the character;
  it is superseded by v2 below after the user's off-model feedback.
  The forage clip uses four 200ms poses with contact at pose 2. Fishing poses map to
  cast, wait/bite and fight phases; procedural line and bobber feedback remains.
- Status: forage is integrated and pending user playtest approval; fishing v1 is
  preserved for provenance but no longer used.

### A1/A4 fishing v2

- Source: `art/sprites/world-knight-fishing-v2.png`, generated using
  `public/world/knight-idle.png` and `public/world/knight-walk.png` as references.
  Image-generation model undisclosed. Exact prompt: “Create an ORIGINAL pixel-art
  sprite sheet for the game Darkages. The attached images show the exact SAME
  approved knight character: use their design and proportions as the strict
  reference, not merely inspiration. Preserve the bright blue plumed helmet/hood
  with closed gold-trimmed visor, blue and gold armor, broad gold shoulder trim,
  navy body, boots, dark pixel outline, chunky pixel size and compact proportions
  in every frame. The helmet and plume must always remain on; never reveal hair or
  change to a different character. Make an animation production sheet with exactly
  4 columns and 4 rows on a genuinely transparent background. Rows show down/front,
  left, right, and up/back respectively, matching the references' viewing
  directions; never rotate direction within a row. Columns show (1) standing with
  a slender brown fishing rod in hand, (2) raising the rod to cast, (3) standing
  holding rod toward the water while waiting, (4) pulling/reeling the rod. Keep the
  same knight and the same apparent body size in all 16 cells, with boots planted
  on a consistent baseline. Entire body and rod must fit comfortably inside each
  equal grid cell, no overlaps between cells, ample transparent padding; no oversized
  rod, fishing line, bobber, fish, extra characters, text, frame, background, or grid.
  Distinct articulated arms and rod positions communicate the animation while keeping
  the character unmistakably identical to the supplied knight. Sharp original pixel
  art; not a mockup.”
- The 1254x1254 source uses measured row boundaries 0/313/600/900/1254. The
  generated side rows both face right, so the first side row is mirrored to face
  left. The slicer thresholds alpha, anchors the blue character silhouette rather
  than the rod, and scales by 0.25 into 96px cells with feet at y=88. The larger
  cell leaves room for the rod without changing character size; the scene uses the
  same world-space foot anchor. The line and water effects remain separate.
- Status: generated and integrated. The user likes the current fishing character;
  further refinement can happen later.

### A3 pickup v1 and A4 effects v1

- `art/sprites/world-herb-pickup-v1.png` exact prompt: “Create an ORIGINAL
  pixel-art world pickup sprite for the browser RPG Darkages: one small herb patch
  item, a vivid but natural green sprig with three distinct leaves, a short stem and
  two tiny white blossoms. Direct top-down 2D game view so it reads on a forest
  floor, chunky clean pixels, crisp dark outline, restrained forest-green palette
  with a few bright highlights. The sprite is isolated, centered, fully visible, on
  a genuinely transparent square background. No pot, no soil tile, no shadow, no
  character, no hands, no text, no border, no grid, no lighting gradient, no
  background. Strong clear silhouette that remains legible at 28 by 28 pixels; this
  is a runtime game pickup asset, not a concept illustration.”
- `art/sprites/world-fishing-effects-v1.png` exact prompt: “Create an ORIGINAL
  pixel-art sprite sheet of fishing water effects for the browser RPG Darkages.
  EXACTLY 4 equal columns by 4 equal rows, 16 separate 64x64 effect cells on a
  genuinely transparent background. No gridlines, no borders, no labels, no text,
  no full background water, no tiles or scenery. Effects are top-down arcade RPG
  pixel art, crisp dark outlines, restrained teal-blue water with pale aqua
  highlights and a few warm golden bite sparks. Each row is one 4-frame animation,
  with timing shown left to right: row 1 soft idle pond ripple around a tiny red-and-
  white fishing bobber; row 2 a clear fish-bite ring and small yellow splash around
  the bobber; row 3 a stronger hooked-fish splash with a few bright bubbles; row 4 a
  celebratory catch splash with a small original silver-green minnow briefly jumping
  from the water. Keep each complete effect centered within its own cell with
  generous transparent padding, consistent size, no overlap between cells. Make
  consecutive frames visibly animate the ripples/splash/bubbles while preserving the
  effect's center. Readable at 32 pixels. Pure transparent canvas outside the
  isolated water effect; no gradients, glow halos or checkerboard backgrounds. This
  is a precisely laid out runtime sprite sheet, not a mockup.”
- The herb source is alpha-thresholded at 180, cropped to its silhouette and reduced
  to a 32x32 world pickup. The fishing-effects source is alpha-thresholded, cropped
  per 256px cell and centered in a 256x256 atlas; rows map to idle, bite, hooked and
  catch phases and each row animates over four frames.
- Status: generated and integrated; deterministic outputs and mobile browser fishing
  flow are verified. User playtest approval remains.

### A3 tree harvest v1

- Source `art/sprites/world-tree-harvest-v1.png`, generated with the image-generation
  tool (underlying model undisclosed), using `public/world/oak.png` and
  `public/world/pine.png` as references. Exact prompt: “Create an ORIGINAL pixel-art
  sprite sheet for the Darkages top-down RPG. Use the supplied oak and pine tree
  images as precise visual style and appearance references: keep the same distinct
  shapes, branch/canopy proportions, dark outlines, green and brown palette,
  perspective and pixel scale. EXACTLY 4 equally sized columns by 2 rows on a
  genuinely transparent background. Row 1 is the same OAK in each cell; row 2 is the
  same PINE in each cell. Columns left to right: (1) upright tree with a small fresh
  pale axe notch at the base of its trunk, (2) upright tree with a larger deep V-shaped
  chop notch at the same base position, (3) the same chopped tree beginning to fall
  RIGHT approximately 30 degrees from upright, pivoting from the base, (4) the same
  tree falling RIGHT approximately 60 degrees from upright, pivoting from the base.
  Show the complete canopy, trunk and any roots in each generous equal-sized cell;
  no overlaps or clipping. Each row remains the same species and same tree design
  in all frames. All trees are isolated, with no background, no ground tile, no
  shadows, no characters, no text, no labels, no border and no gridlines. Use crisp
  chunky pixel art, not painted illustration. These are clear gameplay resource
  damage and fall frames for a small 2D game. Do not invent extra trees or add
  decorations.”
- The 1536x1024 source is alpha-thresholded at 180 and sliced into eight 112x144
  transparent images, bottom-aligned like the existing trees. Their oak/pine
  bounding sizes are constrained to their intact counterparts to avoid growing on
  contact. One and two successful chops show the corresponding damage images; the
  third plays two 120ms fall frames and returns to the existing stump. The stump is
  limited to 44x40 visible pixels rather than scaling to full tree height; its
  112x144 transparent canvas retains the same base anchor. Reduced motion skips
  falling frames. Resource collision and save state do not change with the artwork.
- Status: generated and integrated; user playtest approval pending.
