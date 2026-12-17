# World overhaul handoff

## Latest checkpoint

- Date: 2026-12-17.
- Milestone: M2 in progress; connected areas and directional walking are built,
  but idle/shoreline art and user approval remain outstanding.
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
- Generated original source sheets and integrated four-direction six-frame Knight
  walking, grass, paths, water, oak and pine via `tools/slice_world_art.py`.
  See `art/MANIFEST.md` for exact prompts, source and approval status.
- Added subtle water animation, reduced-motion handling, map labels and saved
  map-specific positions. Save v6 migrates the former proving-ground position to
  camp without changing legacy progress; unknown map positions recover explicitly.
- Added route/exit/reload, touch, animation and old-save coverage. The preview
  remains opt-in, shows the Knight regardless of chosen party member and does not
  grant resources or affect legacy travel/combat/rewards.

Both generated idle attempts were rejected; the second has five uneven columns,
inconsistent directions and background contamination. They are preserved in
`art/sprites/` for provenance, not integrated.
The experimental world has no active gathering, fishing, construction or battle.

## Exact next task

Finish M2 before claiming the milestone complete: produce and verify genuine
four-direction idle frames (both recorded attempts are unsuitable), add
shoreline/path-edge transitions and richer original camp scenery, then playtest
with the user. Record each source, prompt and output in `art/MANIFEST.md`.

Once M2 is accepted, start M3 physical gathering/fishing or M4 camp placement.
Keep the opt-in boundary and exactly-once reward contract; do not make idle
gathering and active gathering pay for the same action.

## Decisions not yet finalized

- M2 initial maps and tree footprints are in `data/world-preview.json`; final
  scenery/layout and idle frames still need user playtesting and approval.
- Camp naming, resource regeneration times, construction costs and station unlocks:
  tune within the documented progression, do not invent broad systems in M1.
- Combat encounter boundaries, defeat penalties and in-fight persistence: M5.
- Long-term retirement or retention of legacy idle gathering: decide before removing
  old UI; the new offline focus is camp production.
- Controller support and optional crafting minigames are not first-slice promises.

## Checks and blockers

- Camp-props checkpoint: 197 unit tests, lint, production build and all seven
  browser scenarios passed. The source slicing is deterministic; alpha bounds
  and desktop camp layout were inspected. The preview server and tent asset
  returned HTTP 200 locally. Automated secret scanning, coordinated review and
  CodeQL tools were unavailable.
- Full suite: 196 tests across 26 files, lint and production build passed; all
  seven browser scenarios passed. After refining the path texture, the focused
  art and connected-world browser tests passed again.
- The connected-world build was served under `/darkages/` for desktop/mobile art
  inspection with no HTTP or page errors. Terrain remains visually repetitive
  and shores are square.
- Slicer output was checked for reproducibility, transparent frame bounds,
  aligned feet, distinct walking frames and matching tile edges.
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
