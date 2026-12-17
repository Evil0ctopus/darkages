# Art provenance

| Asset | Source | Notes |
|---|---|---|
| `sprites/classes-sheet-v1/v2/v3.png` | AI-generated, original designs | Style-referenced from earlier sheets in this repo only |
| `sprites/attack-sheet-v1/v2/v3.png` | AI-generated, original designs | Style-referenced from the class sheets in this repo |
| `sprites/classes-sheet-v4.png`, `sprites/attack-sheet-v4.png` | AI-generated, original designs | Style-referenced from earlier sheets in this repo only |
| `sprites/enemies-sheet-v1/v2.png` | AI-generated, original designs | |
| `sprites/tiles-sheet-v1/v2.png` | AI-generated, original designs | |
| `public/backgrounds/*.webp` (coast, forest, ruins, keep, marsh, crypt, falls, quarry) | AI-generated, original designs | Per-biome animated page backgrounds, resized and converted to WebP |
| `sprites/enemy-*-v1.png` → `public/sprites/{star_wisp,spire_warden,void_seraph}_enemy.png` | AI-generated, original designs | Starfall Spire enemies, style-referenced from earlier enemy sprites in this repo; background keyed out, scaled to 256px |
| `concepts/spire-background-v1.png` → `public/backgrounds/spire.webp` | AI-generated, original design | Starfall Spire page background, resized and converted to WebP |
| `concepts/world-map-v1.png` | AI-generated, original design | Shipped as `public/map.jpg` |
| `public/icon-192.png`, `public/icon-512.png` | Derived from `public/sprites/knight_front.png` (AI-generated, original) | Cropped, padded and scaled for the web app manifest |
| `public/items/*.png` | AI-generated, original designs | Per-item icons (materials, food, gear, tools) sliced from generated sheets (`concepts/items-sheet-v1..6.png` and earlier), background keyed out and scaled to 96px |
| `concepts/caldera-background-v1.png`, `public/backgrounds/caldera.webp` | AI-generated, original design | Emberfall Caldera biome scene |
| `sprites/enemies-sheet-v3.png`, `public/sprites/{cinder_imp,magma_colossus,caldera_tyrant}_enemy.png` | AI-generated, original designs | Caldera enemies, sliced by `tools/slice_enemies.py` |
| `concepts/icons-sheet-v1.png`, `public/locations/*.png`, `public/items/{rift_key,ember_core}.png` | AI-generated, original designs | Location icons and new item icons, sliced by `tools/slice_icons.py` |
| `concepts/achievements-sheet-v1.png`, `concepts/achievements-sheet-v2.png`, `public/achievements/*.png`, `public/perks/*.png` | AI-generated, original designs | Achievement and ascension perk icons, sliced by `tools/slice_icons.py` |
| `concepts/items-sheet-v7.png`, `public/items/ember_*.png` | AI-generated, original designs | Ember gear icons |
| `concepts/world-map-v2.png`, `public/map.jpg` | AI-generated edit of world-map-v1, original design | World map repainted with Starfall Spire and Emberfall Caldera |
| `public/items/{emberfin,rift_feast,fire_ward,bog_ward,aegis_draught}.png` | Hand-drawn programmatically (Pillow), original designs | Placeholder rift supply icons |
| `concepts/background-frostveil-v1.png`, `public/backgrounds/glacier.webp` | AI-generated, original design | Frostveil Reach background |
| `sprites/enemies-sheet-v4.png`, `public/sprites/{frost_sprite,glacier_golem,glacial_wyrm}_enemy.png` | AI-generated, original designs | Frostveil enemies |
| `concepts/icons-sheet-v2.png`, `public/locations/frostveil.png` | AI-generated, original design | Frostveil Reach location icon |
| `concepts/world-map-v3.png`, `public/map.jpg` | AI-generated edit of world-map-v2, original design | World map repainted with Frostveil Reach |
| `public/sprites/*_anim.png` | Derived programmatically from the sprites above by `tools/make_frames.py` | Idle/attack/hit frame strips |
| Inline SVG in `src/battleAnimation.js` | Original procedural geometry authored for this project; no third-party assets | Shared slash, strike, arrow, fire, ice, magic, bolt, heal, buff and curse effects |
| `sprites/world-knight-walk-v1.png` → `public/world/knight-walk.png` | AI-generated original, using `public/sprites/knight_front.png` as reference | Four-direction walking; sliced by `tools/slice_world_art.py`; review pending |
| `sprites/world-forest-tiles-v1.png` → `public/world/{grass,path,water,oak,pine}.png` | AI-generated original, using `public/tiles/forest_a.png` as reference | Forest source sheet, sliced by `tools/slice_world_art.py`; review pending |
| `sprites/world-knight-idle-rejected-v1.png` | AI-generated original, using `sprites/world-knight-walk-v1.png` as reference | Rejected: generated six-column walking poses rather than requested idle sheet; not shipped |
| `sprites/world-knight-idle-rejected-v2.png` | AI-generated original, using `sprites/world-knight-walk-v1.png` as reference | Rejected: uneven layout, inconsistent directions and background contamination; not shipped |
| `sprites/world-knight-idle-v3.png` → `public/world/knight-idle.png` | AI-generated original, using `sprites/world-knight-walk-v2.png` as reference | Four-direction idle poses, sliced by `tools/slice_world_art.py`; user review pending |
| `sprites/world-pond-shore-v1.png` → `public/world/shore.png` | AI-generated original, using `sprites/world-ground-v2.png` as reference | Pond bank texture, sliced by `tools/slice_world_art.py`; user review pending |
| `sprites/world-camp-props-v1.png` → `public/world/{tent,campfire,signpost,flowers}.png` | AI-generated original, using `sprites/world-forest-tiles-v1.png` as reference | Camp scenery sliced by `tools/slice_world_art.py`; review pending |
| `sprites/world-camp-chest-v1.png` | AI-generated original, using `sprites/world-camp-props-v1.png` as reference | Angled chest; superseded after user feedback |
| `sprites/world-camp-chest-v2.png` → `public/world/chest.png` | AI-generated original edit, using `sprites/world-camp-chest-v1.png` and `sprites/world-camp-props-v1.png` as references | Front-facing closed chest, sliced by `tools/slice_world_art.py`; user review pending |
| `sprites/world-knight-walk-v2.png` → `public/world/knight-walk.png` | AI-generated original, using `public/sprites/knight_front.png` as reference | Replaces v1 runtime walk; eight poses per direction; user review pending |
| `sprites/world-knight-practice-v1.png` → `public/world/knight-practice.png` | AI-generated original, using `public/sprites/knight_front.png` as reference | Right-facing axe and sword demonstrations; connected-component slicing; user review pending |
| `sprites/world-ground-v2.png` → `public/world/{grass,path,path-edges}.png` | AI-generated original, using `public/tiles/forest_a.png` as reference | Replaces v1 grass/dirt; procedural seamless mirroring and ragged alpha edges; user review pending |
| `sprites/world-training-dummy-v1.png` → `public/world/dummy.png` | AI-generated original, using `sprites/world-camp-props-v1.png` as reference | Fixed practice prop, sliced by `tools/slice_world_art.py`; user review pending |
| `sprites/world-knight-practice-down-v1.png`, `sprites/world-knight-practice-up-v1.png` → `public/world/knight-practice.png` | AI-generated original, using `sprites/world-knight-practice-v1.png` as reference | Front/back axe and sword clips; left uses mirrored full six-pose right clip; expanded atlas needs user review |
| `sprites/world-knight-forage-v1.png` → `public/world/knight-forage.png` | AI-generated original, no image references | Four-direction picking poses; reproducibly sliced by `tools/slice_world_art.py`; exact prompt in `MANIFEST.md`; user approval pending |
| `sprites/world-knight-fishing-v1.png` | AI-generated original, no image references | Superseded fishing poses; user reported the character looked different |
| `sprites/world-knight-fishing-v2.png` → `public/world/knight-fishing.png` | AI-generated original, using `public/world/knight-idle.png` and `public/world/knight-walk.png` as references | Replacement fishing poses, reproducibly sliced by `tools/slice_world_art.py`; exact prompt in `MANIFEST.md`; user likes it for now |
| `sprites/world-herb-pickup-v1.png` → `public/world/herb-pickup.png` | AI-generated original, no image references | World herb pickup; reproducibly sliced by `tools/slice_world_art.py`; exact prompt in `MANIFEST.md`; user approval pending |
| `sprites/world-fishing-effects-v1.png` → `public/world/fishing-effects.png` | AI-generated original, no image references | Bobber, bite, hooked and catch effects; reproducibly sliced by `tools/slice_world_art.py`; exact prompt in `MANIFEST.md`; user approval pending |
| `sprites/world-tree-harvest-v1.png` → `public/world/{oak,pine}-{damaged-1,damaged-2,fall-1,fall-2}.png` | AI-generated original, using `public/world/oak.png` and `public/world/pine.png` as references | Damage and falling tree frames; reproducibly sliced by `tools/slice_world_art.py`; exact prompt in `MANIFEST.md`; user approval pending |

No third-party, ripped, traced or recolored sprites are used. Inspiration (StepCraft look, tactics-style jobs) is mechanical/stylistic only; all names and characters are original.

Add a row for every new or licensed asset (author, license, URL) before shipping it.
