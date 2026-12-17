# World overhaul handoff

## Latest checkpoint

- Date: 2026-12-17.
- Milestone: M1, opt-in scrolling-world foundation, implemented pending review.
- Branch: `copilot/scrolling-world-foundation`.
- Publication: foundation PR targets `copilot/world-overhaul-plan` (planning PR
  #63), not `main`. Resolve current status with
  `gh pr view copilot/scrolling-world-foundation --repo Evil0ctopus/darkages`.
  Neither planning nor foundation is authorized for automatic merge/deployment.
- Live baseline: the original idle/tactical game plus the merged small Whisperwood
  prototype. The user rejected that prototype as too small; do not expand it into
  another fixed-screen board.

## Read to resume

Read `AGENTS.md`, the active sections of `PLAN.md` and `docs/DESIGN.md`,
then `art/MANIFEST.md`. Read [foundation issue #57](https://github.com/Evil0ctopus/darkages/issues/57)
for the integration contract and [world/art issue #58](https://github.com/Evil0ctopus/darkages/issues/58)
for the next task. All six milestone issues are linked in `PLAN.md`.
The conversation is not required to recover the agreed direction.

## Completed in this checkpoint

- Pinned Phaser 3.90.0, lazy-loaded only when the World-tab experimental button is
  opened. The ordinary game does not load the renderer bundle.
- Added `data/world-preview.json`, pure collision/movement/action-event logic in
  `src/worldPreview.js` and renderer/input lifecycle in `src/ui/worldPreview.js`.
- Added a 96x72-tile sandbox with camera following, solid obstacles, held touch and
  normalized WASD/arrow movement. Modals, blur, hidden tabs and exit clear input.
- Save v5 adds only `worldPreview` map/position/facing; legacy progression remains
  authoritative. Invalid preview positions recover explicitly without resetting
  inventory/party/travel. Exit, focus loss and page hiding checkpoint position.
- Animation-event probe demonstrates contact timing without granting items or XP.
- Added simulation/save/browser coverage and recorded measured sprite/tile sizing.
- PR #64 review fixes: ignore held-key repeats after interruptions, transfer focus
  and modality to random events, and freeze probe frames for reduced motion.
  Changed paths: `src/main.js`, `src/ui/worldPreview.js`,
  `e2e/world-preview.spec.js` and `docs/HANDOFF.md`.

This is a technical foundation, not the finished world. No new artwork, resource
gameplay, camp placement, fishing or real-time battle has been built yet.

## Exact next task

M2: generate the directional Knight idle/walk subset of A1 and A2 environment
art using the saved reference/slicing pipeline. Follow the measured 48px terrain,
64px character and foot-anchor contract in `art/MANIFEST.md`; record exact prompts,
source files and provenance. Do not call the standing placeholders finished art.

Build connected camp and Whisperwood maps on the foundation, with safe exits,
depth sorting and persisted map-specific spawn positions. Extend the single-map
position validation/migration when adding maps. Preserve the opt-in boundary and
no-duplicate-reward contract; active gathering comes in M3.

## Decisions not yet finalized

- Production map layouts and object footprints: M2. Initial tile/frame/zoom and
  idle/walk frame counts are now recorded in the art manifest.
- Camp naming, resource regeneration times, construction costs and station unlocks:
  tune within the documented progression, do not invent broad systems in M1.
- Combat encounter boundaries, defeat penalties and in-fight persistence: M5.
- Long-term retirement or retention of legacy idle gathering: decide before removing
  old UI; the new offline focus is camp production.
- Controller support and optional crafting minigames are not first-slice promises.

## Checks and blockers

- Review checkpoint: `npm test` (192 tests), `npm run lint`, `npm run build`,
  and `npm run e2e` (6 tests) passed. The first targeted browser run could not
  launch before Playwright Chromium was installed; the subsequent run passed.
- Full suite: 192 tests across 25 files; lint; production build; all five browser
  scenarios passed. Browser checks cover scrolling/collision, close/reopen/reload,
  touch cancellation, blur/modal interruption and resumption, and position recovery.
- Production build was also served under `/darkages/`: desktop/mobile assets loaded
  without HTTP or page errors. Character scale was visually inspected.
- `npm audit --omit=dev` reported zero runtime vulnerabilities for the pinned
  renderer and its installed dependency.
- Automated secret scanning, coordinated review and CodeQL tools were not available.
  Do not describe unavailable checks as passed.
- Vite reports a large lazy Phaser chunk (~1.19MB raw / 318KB gzip). It loads only
  on preview entry; no warning suppression or global bundle-limit increase.
- No gameplay/art work is blocked by user input at this point. If generation tools
  or required permissions are unavailable, record that explicitly rather than
  substituting emoji or labeling placeholder art as finished.
- M0 approval is required before starting M1. Experimental M1 PR #64 and M2
  PR #66 were started on stacked branches; they do not establish M0 approval.

## Checkpoint discipline

At each completed task, replace the current-status/next-task entries with reality,
link its issue/PR, record checks actually run and push the checkpoint. Do not store
tokens, credentials, personal save data or machine-specific paths here.
User approval is required before merging/deploying experimental milestones.
