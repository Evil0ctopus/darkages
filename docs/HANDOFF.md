# World overhaul handoff

## Latest checkpoint

- Date: 2026-12-17.
- Milestone: M2 in progress. The user liked the revised hotbar preview and agreed
  to idle/shoreline improvements followed by real chopping, fishing and placeable
  camp stations. Four-direction idle and textured pond banks are now integrated;
  their appearance needs playtesting. The prior actions are still feedback only;
  actual chopping, fishing and camp placement have not been implemented.
- Branch: `copilot/connected-world-art`.
- Publication: draft [PR #66](https://github.com/Evil0ctopus/darkages/pull/66)
  targets `copilot/scrolling-world-foundation` (PR #64),
  above planning PR #63, not `main`. Native stack #65 remains in that order.
  The stack is not authorized for automatic merge or deployment.
- Live baseline: the original idle/tactical game plus the merged small Whisperwood
  prototype. The user rejected that prototype as too small; do not expand it into
  another fixed-screen board.
- A new generated tent, unlit fire ring, signpost and flowers now add fixed camp
  scenery; these are not placeable or usable. Tent/fire/sign have collision, and
  an old preview position inside them triggers the existing explicit position
  recovery without changing legacy progress.
- Revised eight-frame walking is tied to actual travel distance. Quiet generated
  grass/dirt replaces the old large leaves/stones; paths have neighbor-aware
  ragged edges with no seams across intersections.
- The new four-frame idle atlas has down/left/right/up rows and a 300ms
  0/1/2/3/2/1 loop, with static frame 0 under reduced motion. Pond banks use
  a generated soil texture and irregular contour; collision follows the outside
  contour so the former rectangular corners do not become invisible walls.
- Axe (1) / Sword (2) hotbar selection and one Action (E) button replace the
  teleporting test buttons. Walk into range of an oak/pine or the camp dummy;
  a ring/hint identifies a compatible target. Out of range means no swing/hit.
  Selection/actions never change position; an accepted action auto-faces the
  nearest matching target and temporarily draws above it. Generated down/up clips
  extend the accepted right clip; left mirrors the full right sequence.
- Actions have one contact, tint and chips/sparks, but no resources, XP, health,
  enemy AI or tool consumption. Tool changes/blur/modal/hidden tab/close cancel
  unfinished events and restore normal rendering depth.
- Reproduced the walking-direction glitch: an old offline-cached six-column
  `knight-walk.png` was decoded by new eight-column frame code. The source v2 rows
  are correctly directional. `tools/slice_world_art.py` now emits content hashes in
  `data/world-art.json`; all world PNG URLs carry those versions. Actual atlas
  dimensions are validated before entry, rather than silently showing bad rows.
- A private, temporary forwarded preview was started for user playtesting. Its
  separate origin uses separate browser storage; it is not the live game or a
  durable deployment. The forwarded address may expire with the session.

## Read to resume

Read `AGENTS.md`, the active sections of `PLAN.md` and `docs/DESIGN.md`,
then `art/MANIFEST.md`. Read [foundation issue #57](https://github.com/Evil0ctopus/darkages/issues/57)
for the integration contract and [world/art issue #58](https://github.com/Evil0ctopus/darkages/issues/58)
for the next task. All six milestone issues are linked in `PLAN.md`.
The conversation is not required to recover the agreed direction.

## Completed in this checkpoint

- Built connected camp (60x44 tiles) and Whisperwood (100x75 tiles) with walkable
  transitions, camera bounds, collidable trees/ponds and tree depth sorting.
- Generated original source sheets and integrated four-direction eight-frame Knight
  walking, directional axe/sword feedback, ground/path edges, camp props, dummy,
  water, oak and pine via `tools/slice_world_art.py`.
  See `art/MANIFEST.md` for exact prompts, source and approval status.
- Added subtle water animation, reduced-motion handling, map labels and saved
  map-specific positions. Save v6 migrates the former proving-ground position to
  camp without changing legacy progress; unknown map positions recover explicitly.
- Added route/exit/reload, touch, animation and old-save coverage. New tests cover
  exact range boundaries, compatible targets, all approach directions, no teleport,
  active/idle rendering depth, tool-change cancellation and a warm old-sheet cache
  while sampling every walking direction. Asset tests verify content hashes.
  Existing path joins, reduced motion and unchanged progress remain covered. The preview
  remains opt-in, shows the Knight regardless of chosen party member and does not
  grant resources or affect legacy travel/combat/rewards.
- This checkpoint changed `src/worldPreview.js`, `src/ui/worldPreview.js`,
  `tools/slice_world_art.py`, `data/world-art.json`, the focused world tests and
  browser spec, documentation/art records, and the new idle/shore source and
  runtime PNGs.

The first two generated idle attempts were rejected; both remain preserved in
`art/sprites/` for provenance, not integrated. Idle v3 is integrated but not yet
approved by the user.
The experimental world has no active gathering, fishing, construction or battle.

## Exact next task

Playtest idle v3 and pond banks with the user; do not treat passing checks as
overall art/gameplay approval. Refine from feedback before calling M2 complete.
Record each source, prompt and output in `art/MANIFEST.md`.

The user approved proceeding next to M3 physical tree chopping, then fishing
and M4 camp placement. Tree chopping requires persistent resource state and
regeneration, visible damaged/falling/stump art, exactly-once drops and save
migration/export/import checks. It is not implemented in this checkpoint.
Keep the opt-in boundary and exactly-once reward contract; do not make idle
gathering and active gathering pay for the same action.

## Decisions not yet finalized

- M2 initial maps, tree/dummy footprints and tool range/clip metadata are in
  `data/world-preview.json`; new idle and shore art still need user playtesting.
  Feedback actions do not complete M3/M5 gameplay.
- Camp naming, resource regeneration times, construction costs and station unlocks:
  tune within the documented progression, do not invent broad systems in M1.
- Combat encounter boundaries, defeat penalties and in-fight persistence: M5.
- Long-term retirement or retention of legacy idle gathering: decide before removing
  old UI; the new offline focus is camp production.
- Controller support and optional crafting minigames are not first-slice promises.

## Checks and blockers

- Idle/shore checkpoint: 204 unit tests, lint, production build (via browser
  runner) and 11 browser scenarios passed. New coverage checks the idle loop,
  reduced motion and bank-contour collision versus formerly empty corners.
  Slicing reproduced the runtime PNGs and hash manifest exactly; all 16 idle
  cells are distinct per direction, transparent, unclipped and foot-aligned.
  Desktop and mobile pond views were inspected; user playtest is still required.
- Hotbar checkpoint: 203 unit tests across 26 files, lint, production build and
  ten browser scenarios passed, including out-of-range no-op, compatible tool
  selection, no teleport, front-of-target action depth and a cached six-column
  atlas versus eight-column code. Original source rows and new action atlas inspected.
- A separate `/darkages/` production build loaded the hotbar icons and versioned
  directional action artwork without HTTP/page errors after the loading changes.
- Slicing reproduced every runtime PNG and the generated hash manifest exactly.
  All 48 directional action cells are transparent, distinct within each clip and
  unclipped. Foot anchors and mobile side/front contact views were inspected;
  the player stays visible above the target and the controls fit at 390x844.
  Walking frames and tile edges were checked earlier.
- Preview hosting previously failed because Vite rejected the forwarded hostname.
  Supply the exact private host via `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS` when
  starting Vite preview; do not disable host checks or broadly allow all hosts.
  Check requests with the forwarded Host header, not just localhost. The production
  build and action asset respond HTTP 200 for that exact host.
- Automated secret scanning, coordinated review and CodeQL tools were not available.
  Do not describe unavailable checks as passed.
- Vite reports a large lazy Phaser chunk (~1.19MB raw / 318KB gzip). It loads only
  on preview entry; no warning suppression or global bundle-limit increase.
- The user liked the hotbar/control preview; the idle and shore additions have not
  yet been playtested by the user. If generation tools are unavailable, do not
  label placeholders as completed animation.

## Checkpoint discipline

At each completed task, replace the current-status/next-task entries with reality,
link its issue/PR, record checks actually run and push the checkpoint. Do not store
tokens, credentials, personal save data or machine-specific paths here.
User approval is required before merging/deploying experimental milestones.
