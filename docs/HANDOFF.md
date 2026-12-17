# World overhaul handoff

## Latest checkpoint

- Date: 2026-12-17.
- Milestone: M2 in progress. The user playtested the first preview, requested
  smoother motion and smaller terrain details, and chose an animation yard before
  functional gathering/combat. The revised yard is ready for another playtest;
  genuine idle/shoreline art and user approval remain outstanding.
- Branch: `copilot/connected-world-art`.
- Publication: this branch targets `copilot/scrolling-world-foundation` (PR #64),
  above planning PR #63, not `main`. Resolve its PR with
  `gh pr view copilot/connected-world-art --repo Evil0ctopus/darkages`.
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
- The visible Walk/Chop/Attack test buttons (E/F shortcuts) explicitly move the
  Knight to safe camp stations. A practice tree and generated dummy have labels,
  axe/sword clips, one contact per test, tint and chips/sparks. Actions are only
  right-facing demonstrations: no resources, XP, enemy AI or damage. Tests are
  repeatable, and blur/modal/hidden tab/close cancel unfinished actions/effects.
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
  walking, right-facing axe/sword demos, ground/path edges, camp props, dummy,
  water, oak and pine via `tools/slice_world_art.py`.
  See `art/MANIFEST.md` for exact prompts, source and approval status.
- Added subtle water animation, reduced-motion handling, map labels and saved
  map-specific positions. Save v6 migrates the former proving-ground position to
  camp without changing legacy progress; unknown map positions recover explicitly.
- Added route/exit/reload, touch, animation and old-save coverage. New tests cover
  safe practice stations, distance-based frames, path joins, both demo actions,
  cancellation, reduced motion and unchanged inventory/party progress. The preview
  remains opt-in, shows the Knight regardless of chosen party member and does not
  grant resources or affect legacy travel/combat/rewards.

Both generated idle attempts were rejected; the second has five uneven columns,
inconsistent directions and background contamination. They are preserved in
`art/sprites/` for provenance, not integrated.
The experimental world has no active gathering, fishing, construction or battle.

## Exact next task

Finish M2 before claiming the milestone complete: produce and verify genuine
four-direction idle frames (both recorded attempts are unsuitable), add
shoreline transitions and playtest the revised animation yard with the user.
Do not treat eight generated walk frames or passing checks as proof of realistic,
approved movement. Refine animation/art from their feedback before expanding.
Record each source, prompt and output in `art/MANIFEST.md`.

Once M2 is accepted, start M3 physical gathering/fishing or M4 camp placement.
Keep the opt-in boundary and exactly-once reward contract; do not make idle
gathering and active gathering pay for the same action.

## Decisions not yet finalized

- M2 initial maps, tree/dummy footprints and practice station/clip metadata are in
  `data/world-preview.json`; final scenery/layout, gait and idle frames still need
  user playtesting and approval. Demo actions are not full directional M3/M5 art.
- Camp naming, resource regeneration times, construction costs and station unlocks:
  tune within the documented progression, do not invent broad systems in M1.
- Combat encounter boundaries, defeat penalties and in-fight persistence: M5.
- Long-term retirement or retention of legacy idle gathering: decide before removing
  old UI; the new offline focus is camp production.
- Controller support and optional crafting minigames are not first-slice promises.

## Checks and blockers

- Animation-yard checkpoint: 200 unit tests across 26 files, lint, production
  build and nine browser scenarios passed. Desktop/mobile layout, atlas
  articulation, weapon clearance, action placement and ground scale were inspected.
  At 390x844 the compact controls leave a 390x472 canvas with every test visible.
- A separate production build with `/darkages/` base loaded both action clips and
  terrain without HTTP/page errors. Its temporary inspection server was closed.
- Slicing is deterministic; transparent frame bounds, foot anchors, distinct
  walking/action frames and tile edges were checked. Water shores remain square.
- Preview hosting previously failed because Vite rejected the forwarded hostname.
  Supply the exact private host via `__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS` when
  starting Vite preview; do not disable host checks or broadly allow all hosts.
  Check requests with the forwarded Host header, not just localhost. The production
  build and action asset respond HTTP 200 for that exact host.
- Automated secret scanning, coordinated review and CodeQL tools were not available.
  Do not describe unavailable checks as passed.
- Vite reports a large lazy Phaser chunk (~1.19MB raw / 318KB gzip). It loads only
  on preview entry; no warning suppression or global bundle-limit increase.
- The user has not approved the new art or playtested this branch. If generation
  tools are unavailable, do not label placeholders as completed animation.

## Checkpoint discipline

At each completed task, replace the current-status/next-task entries with reality,
link its issue/PR, record checks actually run and push the checkpoint. Do not store
tokens, credentials, personal save data or machine-specific paths here.
User approval is required before merging/deploying experimental milestones.
