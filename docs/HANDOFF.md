# World overhaul handoff

## Latest checkpoint

- PR #78 conflict integration on `copilot/playable-game-improvements`:
  reconciled this handoff with the merged Woodcutting progression on `main`.
  Checks: 268 unit tests, lint, build and 64 browser tests passed; the build
  reported its large-chunk warning. The first browser run lacked Chromium and
  passed after installation. Next: review the playable-game slice, then expand
  item sources and recipe guidance. New-head CI remains unevaluated.

- PR #78 conflict integration on `copilot/playable-game-improvements`:
  reconciled `PLAN.md` and this handoff with the current `main` checkpoints;
  clarified the already-merged experimental branches in
  `docs/PLAYABLE-GAME-ROADMAP.md`. The playable-game priority remains unchanged.
  Checks: 264 unit tests, lint, build and 64 browser tests passed; the build
  reported its large-chunk warning. The first browser run lacked Chromium;
  it passed after installation. Next: review the playable-game slice, then
  expand item sources and recipe guidance. New-head CI remains unevaluated.

- PR #78 review follow-up on `copilot/playable-game-improvements`: Bag skill
  disclosures retain their individual open states across gathering and crafting
  payouts and tab changes without changing saves. Changed `src/main.js`,
  `src/ui/bag.js` and `e2e/smoke.spec.js`. Checks: 247 unit tests, lint,
  production build and all 46 browser tests passed. No blockers. Next: review
  and release this playable-game slice, then expand item sources and recipe
  guidance.

- The user paused experimental world work and chose to expand the existing
  playable game, preserving saves and core rules. The durable checklist is
  `docs/PLAYABLE-GAME-ROADMAP.md`. Work on
  `copilot/playable-game-improvements`, based on `main`, not the experimental
  branches. First slice: Bag skill XP, next unlocks and activity/recipe locations.
  Deeper specializations, items, battles and maps remain planned. No experimental
  merging or deployment is authorized by this change in direction.
  The first slice is implemented in `src/ui/bag.js`, with focused UI and mobile
  browser coverage. All 247 unit tests, lint, production build and two targeted
  browser scenarios passed. Dedicated secret scanning, automated review and
  CodeQL tools were unavailable. The feature awaits review and release; next
  expand item sources and recipe guidance, then design meaningful skill choices.

- User-prioritized legacy Woodcutting progression on
  `copilot/woodcutting-progression` (issue #81): added Mature Oak (Lv 5, Whisperwood)
  and Ancient Ironbark (Lv 8, Highwater Falls). They use existing oak and
  ironbark logs, so no save migration, items, recipes or art are needed; the
  physical-gathering preview and world-overhaul acceptance gates are unchanged.
  Added unlock, cycle reward, data reachability and locked-UI tests; README and
  PLAN record the side task. Validation: all 264 unit tests, lint, production
  build and 57 browser tests passed at that checkpoint. PR #82 is now merged
  into `main`; GitGuardian passed and Copilot review found no actionable issues.
  At that checkpoint, the test/deploy workflow was `action_required` and had
  not run.

- PR #76 conflict integration on `copilot/camp-chest-storage`: reconciled chest
  storage with the now-merged real-time combat and tactical encounter changes.
  Conflict resolutions touched `README.md`, `art/MANIFEST.md`,
  `docs/HANDOFF.md` and `src/ui/worldPreview.js`, alongside the `main`
  integration. Checks: 263 unit tests, lint, build and 61 browser scenarios
  passed; the build emitted its large-chunk warning. Chromium was installed
  after the first browser run could not launch. Next: user playtest chest
  placement, storage and appearance; approval remains pending. New-head CI
  has not yet been evaluated.

- PR #76 review fix on `copilot/camp-chest-storage`: suspend chest keyboard
  handling while an event blocks the preview, so event choices remain reachable.
  Changed `src/ui/worldPreview.js` and `e2e/world-preview.spec.js`. The targeted
  browser regression, 254 unit tests, lint, production build and all 57 browser
  scenarios passed. Next: user playtest chest placement, storage and appearance;
  approval remains pending. PR #75 is now merged into `main`.

- Chest orientation feedback: the user liked the generated chest better but
  asked for it to face straight toward the player. A front-facing v2 source
  replaces the angled v1 runtime sprite through the same slicing and asset-hash
  pipeline. Slicing reproduced the runtime image and hash manifest; 254 unit
  tests, lint, production build and 56 browser scenarios passed. Dedicated secret
  scanning, CodeQL and automated review tools were unavailable. Next: reload the
  chest playtest and review the new orientation; user approval remains pending.

- Chest art feedback: the user rejected the procedural placeholder because it
  did not follow the established artwork pipeline. Replaced it with an original
  generated closed-chest source using the camp-prop sheet as the style reference;
  `tools/slice_world_art.py` produces the versioned 48x48 runtime asset.
  Slicing reproduced the runtime image and hash manifest, and desktop/phone
  placement was inspected. Lint, 254 unit tests, production build and 56 browser
  scenarios passed. Dedicated secret scanning, CodeQL and automated review
  tools were unavailable. The new art is integrated but not yet approved; next
  ask the user to reload the chest playtest and review it in camp. The open-chest
  art state is deferred.

- Camp chest playtest on `copilot/camp-chest-storage`, originally based on
  `copilot/forest-tactical-encounter`: free placement was explicitly
  chosen for now; crafting from gathered materials is future work. Named chests
  store stackable inventory items; moving preserves contents and dismantling
  requires emptying them. Each rename or transfer saves camp and inventory
  atomically. Save v12 validates chest names/contents and preserves older saves.
  The initial procedural chest visual was rejected and has been replaced as above.
  Changes cover `data/camp.json`, `src/camp.js`, `src/save.js`,
  `src/ui/worldPreview.js`, `index.html`, `src/style.css`, focused tests and
  design/art/plan records. Checks passed: 254 unit tests, lint, production build
  and 56 browser scenarios including touch and failed storage writes. Dedicated
  secret scanning, CodeQL and automated review tools were unavailable.
  Next: user playtest placement, storage and appearance;
  the chest branch should not be merged or deployed without approval. Functional
  stations and material-based chest crafting remain.

- PR #75 conflict integration on `copilot/forest-tactical-encounter`: reconciled
  the tactical encounter with the merged real-time experiment and roadmap.
  The roaming slime pauses while a real-time encounter is active, then returns.
  Changed `src/ui/worldPreview.js`, `e2e/world-preview.spec.js`, `index.html`,
  `PLAN.md`, `README.md`, `docs/DESIGN.md`, `docs/GAMEPLAY-ROADMAP.md` and this
  handoff, alongside the integrated `main` changes. Checks: 260 unit tests,
  lint, build and 57 browser scenarios passed. The build emitted its large-chunk
  warning. Next: user playtest slime size and contact; do not merge or deploy
  without approval. New-head CI remains to be evaluated after publication.

- PR #75 review follow-up on `copilot/forest-tactical-encounter`: world-battle
  saves now require resumable battle data and the forest encounter marker;
  malformed saves are left untouched and legacy encounters remain accepted.
  Changed `src/save.js`, `test/save.test.js` and this handoff. Targeted tests,
  all 253 unit tests, lint, production build and all 53 browser scenarios passed.
  The first browser run lacked Chromium; it passed after installing it. Secret
  scanning found no secrets and CodeQL found no alerts. Next: user playtest the
  slime size and contact; do not merge or deploy without approval.

- Roaming playtest feedback: the user likes the less predictable movement but
  requested a smaller slime. The forest sprite is now 35 by 35 instead of
  48 by 48 (about 27% smaller in each dimension), and its contact distance is
  reduced from 25 to 21 to better fit the smaller sprite. Changed
  `src/ui/worldPreview.js`, `src/worldEncounter.js` and
  `test/worldEncounter.test.js`. Lint, 251 unit tests, production build and 53
  browser scenarios passed. Dedicated secret scanning, CodeQL and automated
  review tools were unavailable. Next: playtest its size and encounter contact;
  PR #75 remains experimental and must not be merged or deployed without approval.

- Tactical world encounter on `copilot/forest-tactical-encounter`: one visible
  slime wanders around Whisperwood, never camp, and contact enters the existing
  tactical battle. Victory grants the encounter's rewards and suppresses respawn
  for ten minutes; fleeing returns to the forest with ten seconds of safety;
  defeat returns to camp. The user chose the flee/defeat destinations. Save v11
  stores the respawn time and the battle's world return position; entry and
  result/return are saved before proceeding and failed writes stop the transition.
  Reloading resumes the battle. If a legacy craft is interrupted by the encounter,
  its reserved ingredients are returned atomically. Invalid encounter data stops
  startup without overwriting the save. Changed `src/worldEncounter.js`, `src/ui/worldPreview.js`,
  `src/main.js`, `src/battleUi.js`, `src/save.js`, `data/encounters.json`,
  `index.html`, related tests and documentation. No new art; the slime uses the
  existing static enemy sprite. Lint, 249 unit tests, production build and all
  52 browser scenarios passed, including touch, `/darkages/`, reload, outcomes,
  rewards and storage failures. Dedicated secret scanning, CodeQL and automated
  review tools were unavailable. Next: user playtest the encounter and feedback;
  no merge or deployment without approval. PR #73 is a merged but unapproved
  real-time experiment, and PR #74 added the broader gameplay checklist.
  The first branch CI run failed an existing battle test that polled the brief
  windup after it had already passed. The test now records phase transitions and
  enemy position with a MutationObserver, retaining its sequencing and reload
  assertions; eight repeated runs passed with two workers. A second CI run
  exposed a separate base-path test teardown racing outstanding artwork requests.
  That test now verifies both battle sprites decode and waits for network idle;
  eight repeated runs passed with two workers. A third run found a hotbar
  fixture being overwritten by the live game's periodic save before reload.
  World-preview fixtures now apply on reload before game startup; the hotbar
  case passed eight repetitions and the full 52-test suite passed locally with
  two workers. Rerun branch CI.

- Roaming feedback: the user liked the encounter but found the fixed back-and-forth
  slime predictable. Its movement now chooses new random directions, moves in two
  dimensions around the forest, avoids obstacles and stays away from the camp
  exit. Gameplay movement continues with reduced motion enabled; roaming position
  resets on reopening the preview and while the slime is waiting to respawn.
  The existing encounter and save rules remain unchanged. Lint, 251 unit tests,
  production build and all 53 browser scenarios passed. An initial full browser
  run timed out in the existing service-worker test; three focused repetitions
  and a full rerun passed. Branch CI passed on the roaming update. The user said
  the movement was better; the smaller sprite still needs playtesting.
- Gameplay direction checkpoint on `copilot/gameplay-roadmap`: the user asked
  for a durable list covering the whole game, not just battles. Added
  `docs/GAMEPLAY-ROADMAP.md` and linked it from `PLAN.md`. It distinguishes
  implemented legacy systems and preview features from future integration,
  storage, production, mining, exploration, animation and progression.
  The user's proposed roaming-enemy-to-tactical-battle direction needs design
  review; PR #73's real-time experiment is now merged but is not approved for
  deployment on the basis of the earlier camp approval. Next task:
  use the list to agree the next bounded milestone and its encounter/return and
  persistence behavior before implementing it. This checkpoint changes only
  documentation. Branch: `copilot/gameplay-roadmap` (PR #74). Conflict
  integration with `main` reconciled the roadmap with the merged combat slice.
  Checks: `git diff --cached --check`; runtime checks not run for the
  documentation-only changes relative to `main`. No integration blockers.

- PR #73 review fixes on `copilot/real-time-combat`: combat spawns and arena
  bounds respect map edges; recovery movement uses remaining frame time; dodge
  avoids damage; attack impact is tested. Touch Shield Bash and dodge, camera
  follow and encounter visual cleanup are fixed without changing saved position.
  Changed paths: `src/realTimeCombat.js`, `src/ui/worldPreview.js`,
  `test/realTimeCombat.test.js`, `e2e/world-preview.spec.js`, `index.html`,
  `src/style.css`, `README.md` and this handoff. Checks: targeted combat tests,
  `npm test` (253 tests), `npm run lint`, `npm run build`, and
  `CI=true npm run e2e` (46 tests) passed. The build reports its large-chunk
  warning. At that checkpoint, user playtesting was still needed, with remaining
  M5 art, persistence and balance work separate.

- M5 initial real-time combat slice on `copilot/real-time-combat`: selectable
  Combat mode starts a bounded Knight/White Healer encounter against a Slime and
  Wolf. WASD/arrow movement, Action basic attack, Q Shield Bash, X dodge and P
  pause are implemented. The simulation is frame-rate independent, pauses freeze
  updates, companion behavior follows/attacks/heals, and damage resolves once.
  Victory/defeat change the encounter state with no legacy inventory or quest
  rewards. This is not a complete M5 milestone: bespoke art, defeat penalties,
  encounter persistence and balance tuning remain. Changed paths include
  `src/realTimeCombat.js`, `src/ui/worldPreview.js`, `index.html`,
  `src/style.css`, unit/browser tests and this roadmap.

- M4 initial building slice on `copilot/camp-building-foundation`: place, move
  and dismantle tents and decorative campfires with green/red footprint feedback.
  A tent costs five oak logs and a campfire three; moving is free, dismantling
  refunds materials, and up to 100 objects are supported. The simulation blocks
  overlaps and access loss; save v10 validates placements and preserves old saves.
  Camp updates save inventory and objects together; a failed write leaves both
  unchanged. Invalid saved camp data stops startup rather than replacing the save.
  Existing fixed props remain scenery. Storage, production, new A5 artwork and
  real-time combat are not part of this slice. Changed paths include
  `data/camp.json`, `src/camp.js`, `src/worldPreview.js`,
  `src/ui/worldPreview.js`, `src/main.js`, `src/save.js`, `index.html`,
  `src/style.css`, unit/data/save tests, browser tests and the related docs.
  Validation: lint, 246 unit tests, production build and 43 browser scenarios
  passed, including phone touch and the `/darkages/` base path. Dedicated secret
  scanning, CodeQL and automated review tools were unavailable. The user described
  the existing preview as looking good but basic; this is not specific approval
  of all remaining M2/M3 art. Exact next task: review this bounded
  experimental slice; the user approved the result. The camp PR is being
  resolved for merge after PR #71. Afterward implement M5 real-time combat;
  safe named chests and station production remain separate M4 work.

- PR #70 was merged to `main` on 2026-12-17. Its merge workflow
  (`50118414146`) initially failed one browser test and skipped deployment;
  its second attempt passed and deployed successfully. The failing
  assertion compared `cameraY` along with player position immediately after a
  no-op Action; Phaser camera-follow was still settling (local reproduction
  changed cameraY from 113.09 to 113 while x/y remained 360). Branch
  `copilot/fix-world-preview-camera-test` updates the assertion to check player
  x/y only and waits for numeric x/y attributes after preview readiness. The
  camera and idle-preview tests passed five repeated runs each; lint, all 239
  unit tests, production build and all 38 browser scenarios passed locally.
  Exact next task: push the bounded fix, open a PR, and confirm its CI passes.
  The user reports that the battle fix worked in existing games. Never clear
  browser site data.

- PR #70 implementation (merged and deployed): preliminary update
  fetches leave the offline shell untouched, and the final save precedes cache
  cleanup so failure keeps offline files and the current page. Changed paths:
  `public/sw.js`, `src/update.js`, `test/update.test.js`, `PLAN.md`,
  `docs/DESIGN.md`, `docs/HANDOFF.md`.
  Checks: all 15 targeted update tests, all 239 unit tests, lint, production build
  and all 38 browser scenarios passed before merge. Chromium installation
  resolved the initial browser-launch blocker. CodeQL found no alerts; secret
  scanning found no secrets on that PR. The merge-triggered workflow initially
  failed the world-preview camera browser assertion; its rerun passed and deployed.

- Save-preserving update recovery: branch `copilot/save-safe-updates`, based on
  then-current `main` (`66504c4`, merged/deployed PR #69). The user reported that a fresh
  Edge game renders battle sprites but the existing Chrome game does not.
  Publication: [PR #70](https://github.com/Evil0ctopus/darkages/pull/70) targets
  `main`; the implementation is merged and deployed after a successful CI rerun.
  Settings -> App now has **Check for updates & reload**. It saves first, checks
  fresh HTML, updates/activates the existing worker with bounded waits, saves
  the latest state, clears only `darkages-v<number>` file caches and performs a
  cache-busted reload. It leaves localStorage and notification subscriptions
  alone. Accessible status reports offline, storage and worker failures without
  reloading, and double-clicks are prevented. No save migration is needed.
  The new worker is `darkages-v3`; unhashed fetches also revalidate the HTTP cache,
  activation no longer deletes unrelated apps' caches, and refreshed HTML is
  retained under its canonical URL so the next offline reopen still works.
  Changed paths: `index.html`, `src/main.js`, `src/update.js`, `public/sw.js`,
  `test/update.test.js`, `e2e/update.spec.js`, README and these progress/design docs.
  All 237 unit tests, lint, production build and all 38 browser scenarios pass.
  Additional real-worker checks at `/darkages/` verify update/offline reopening
  and upgrade from the exact previous Pages artifact's v2 worker to v3 without
  losing the existing save or another app's cache.
  After the final query-URL offline alias refinement, all 237 unit tests, lint
  and the six smoke/update browser cases passed again. Direct patch review is
  complete; a limited common-secret-pattern scan found no matches. This is not a dedicated
  scanner. GitGuardian's PR check also passed on the implementation commit.
  Dedicated review, CodeQL and secret-scanning tools are unavailable in this session.
  The user confirmed that the battle fix worked in existing games. An already-loaded
  old copy cannot acquire a new button without
  loading new code; use a fresh navigation on the same origin, never clear site
  data. Close other old game tabs. Do not mark the world milestones complete.

- Battle sprites follow-up (2026-12-17): user reports live living units are blank
  while defeated enemies show. Reproduced in a production build: relative CSS
  sprite URLs resolve against the hashed stylesheet's `assets/` directory, unlike
  static `<img>` URLs and the preflight loader. `src/battleUi.js` now resolves the
  shared sprite directory against `document.baseURI`. New browser regressions
  verify the actual rendered image URL and decoding at `/` and `/darkages/`
  through movement, impacts and turns. Follow-up PR #69 also contains the
  result-music correction. All 224 unit tests, lint, production build and all 35
  browser scenarios pass. PR #69 merged and its Pages deployment succeeded.
  The exact deployed artifact also renders correctly locally with a real worker.
  Direct live-site DNS is unavailable here; live verification in the user's
  existing Chrome game remains pending.
  Checklist: `docs/BATTLE-PROGRESS.md`.

- Battle presentation release (2026-12-17): user playtested and approved shared
  attack effects, asked to defer unique skill animations, and authorized getting
  this pass into the live game. Checklist: `docs/BATTLE-PROGRESS.md`; branch
  `copilot/animated-battles`. Current `main` already contains the world work and
  cache fix; preserve them while integrating battle changes. The world milestone
  approvals below remain unchanged. Release PR #68 passed full CI and deployed;
  its audio-timing review finding is corrected in follow-up PR #69. Unique skill animations
  remain deferred; the complete battle checklist is preserved for later work.

- Playtest approval date: 2026-12-17.
- Milestone: M2 remains in progress; the user playtested and approved the
  four-direction idle animation and pond shoreline on Dec 17. Camp prop approval
  is still pending beyond scale. M3 tree harvesting, herb-patch foraging and
  playable fishing are implemented locally with generated tree damage/fall art.
  The user gave positive feedback after the stump/fishing playtest request;
  foraging and remaining art review are still pending. Tree resources persist across reloads,
  award one log and one woodcutting XP per contact, and regrow ten minutes after
  depletion unless the player removes the stump.
  Herb pickups award one herb and 9 foraging XP per contact and use the same
  ten-minute persisted regrowth.
- Branch: `copilot/connected-world-art`.
- Publication: [PR #66](https://github.com/Evil0ctopus/darkages/pull/66)
  targets `main`, after foundation PR #64 and planning PR #63 were merged.
  The experimental milestone is not authorized for automatic merge or deployment.
- The M3 gathering/fishing checkpoint is part of PR #66.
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
- Axe contacts now chip trees and persist remaining hits; three contacts yield
  three logs and three woodcutting XP, then leave a stump for ten minutes. One
  further axe contact removes the stump permanently without an extra reward and
  clears its collision. The
  stump is sliced from the original terrain source; generated oak/pine damage and
  fall frames replace the former tint/rotation, pending user approval. Axe actions
  against the training tree award exactly once at contact. Sword/dummy actions remain
  feedback-only. Tool changes/blur/modal/hidden tab/close cancel unfinished events.
- Reachable herb pickups are defined in camp and Whisperwood. Forage (3) auto-faces
  a patch, awards one herb and 9 foraging XP exactly at the contact event, then
  hides it until its persisted ten-minute regrowth. Each patch has a 25% chance of
  an additional basic bait. Generated pickup art and a
  four-direction forage animation are integrated, pending user playtest approval.
- Rod (4) targets pond water. Hold Action through full charge to cast, or release
  early for a shorter cast, then wait for a bite, hook,
  then reel while managing tension; minnows and level-3 trout are in both ponds.
  The player selects an owned rod and may enable basic bait, purchased at markets
  or found while foraging. A baited cast consumes and saves one bait on release,
  even if the fish escapes. Fish selection respects skill and pond, with higher
  skill, Ironbark rod and bait improving higher-level fish odds.
  Fishing assist is saved, opt-in and off by default; when enabled it auto-hooks
  and keeps tension safe while still requiring the player to reel. Interrupted
  sessions are transient and award nothing; catches save immediately.
- Save format v9 adds permanent stump removal to persisted resource states while
  preserving older tree timers and the fishing-assist preference (off by default).
  Catch rewards use the existing inventory/skill save path.
- Generated four-direction fishing poses now show ready/cast/wait/reel stages with
  the rod. A generated four-phase bobber/splash atlas replaces the simple
  procedural bobber effects; the connecting line remains procedural.
- The user reports that the stump looked larger than its tree, and says to prioritize
  object scale relative to the character; the current character-to-tree scale is good.
  Stump art was reduced to a 44x40 maximum visible size while retaining its bottom
  anchor; upright oak damage frames now match the intact tree's size. Browser tests
  compare visible bounds for stump and both tree species. Other camp object bounds
  were inspected. The user subsequently said the corrected stump and camp prop
  proportions look good; this is not blanket approval of the remaining art.
- The user reported that holding the Action button did not cast and that the
  bobber appeared on shore. Full charge now casts without requiring release,
  touch Action disables browser panning, and focused Space/Enter supports holding.
  Cast targets are inside the rendered water contour, with distance based on charge.
- The user reported that the character looked different while holding a rod.
  Fishing v2 was generated using the approved idle and walk sprites as references,
  replacing the off-model v1 runtime sheet. It keeps the helmet and character size,
  and uses 96px cells to fit the rod without moving the feet. The user likes it
  for now and says it can be perfected later.
- After being asked to try stump removal, casting and catching a fish, the user
  responded, "Its good I like it." They did not specify individual test outcomes.
- Gathering contacts and fish catches now show transient item and XP gains above
  the player; reduced motion uses static feedback. Bait and rod choices are
  session-local controls, not new save preferences. The user requested the reward
  feedback and skill/rod/bait-dependent catches; their playtest remains outstanding.
- Desktop (1365x900) and phone (390x844) visual inspection caught and fixed two
  rendering defects: available herbs referenced a missing texture after restoration,
  and every tree contact played the felling/stump effect instead of only depletion.
  Browser checks now verify actual target/impact texture keys, not just reward state.
  Reduced motion freezes fishing splash frames while catching still works.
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
for the integration contract and [gathering/fishing issue #59](https://github.com/Evil0ctopus/darkages/issues/59)
for the current task. All six milestone issues are linked in `PLAN.md`.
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
  Existing path joins, reduced motion and unchanged progress remain covered. The
  preview remains opt-in and shows the Knight regardless of chosen party member.
- The current local gathering/fishing checkpoint also changes `src/worldPreview.js`,
  `src/ui/worldPreview.js`, `src/main.js`, `src/save.js`, `data/world-preview.json`,
  `data/world-art.json`, `tools/slice_world_art.py`, `public/world/stump.png`,
  save/world unit tests, the browser spec, and the roadmap/handoff/art records.

The first two generated idle attempts were rejected; both remain preserved in
`art/sprites/` for provenance, not integrated. The user approved idle v3 and the
pond shore art; camp prop approval remains pending.
The experimental world has active tree chopping, foraging and fishing, but no
construction or real-time battle. Legacy idle gathering remains separate and
unchanged.

## Exact next task

The local changes pass 219 unit tests, lint, production build and all 19 browser
scenarios, including reward messages and bait persistence/cancellation. Fishing v2 was generated from the
approved knight references and the user likes its current appearance; further
polish can wait. Next, ask the user to playtest the new reward feedback, optional
bait and selectable rods, then review foraging and remaining unapproved visuals.
Chopping the stump prevents regrowth and gives no extra reward; an untouched stump
still regrows after ten minutes. Existing depleted trees may need another tree or
ten minutes' regrowth. The preview has separate browser save data.
Save v9 preserves existing tree timers and fishing assist; in-progress fishing does
not persist, and catch rewards persist immediately. Do not mark M3 complete until
the remaining foraging and visual review is resolved.

M2 is not formally complete: the user approved idle v3 and the pond shoreline,
but the fixed camp prop art has not been explicitly approved. Do not mark the
milestone issue closed based only on this playtest.

## Decisions not yet finalized

- M2 initial maps, tree/dummy footprints and tool range/clip metadata are in
  `data/world-preview.json`; idle and shore art are approved, camp prop art is not.
- Chopping reuses the source-sheet stump with generated oak/pine damage and fall
  images. These and the generated forage, pickup and water-effect art await user
  playtest approval; the fishing character is liked for now and the connecting line
  remains procedural.
- Camp naming, resource regeneration times, construction costs and station unlocks:
  tune within the documented progression, do not invent broad systems in M1.
- Combat encounter boundaries, defeat penalties and in-fight persistence: M5.
- Long-term retirement or retention of legacy idle gathering: decide before removing
  old UI; the new offline focus is camp production.
- Controller support and optional crafting minigames are not first-slice promises.

## Checks and blockers

- Base integration for PR #66 reconciles `PLAN.md`, `docs/DESIGN.md`,
  `art/MANIFEST.md` and this handoff. The documentation-only resolution was
  checked with `git diff --cached --check`; runtime checks were not rerun.
- Idle/shore checkpoint: 204 unit tests, lint, production build (via browser
  runner) and 11 browser scenarios passed. New coverage checks the idle loop,
  reduced motion and bank-contour collision versus formerly empty corners.
  Slicing reproduced the runtime PNGs and hash manifest exactly; all 16 idle
  cells are distinct per direction, transparent, unclipped and foot-aligned.
  Desktop and mobile pond views were inspected; the user approved idle and shore art.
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
- The first full browser run timed out waiting for the service worker while a
  separate production build was running concurrently. A full rerun without the
  concurrent build passed all 18 scenarios; the precise cause was not established.
- Local preview inspection rendered the replacement fishing pose, but its external
  Google Fonts request failed DNS in this environment.
- Reward/bait checkpoint: 219 unit tests, lint, production build (via the browser
  runner), and 19 browser scenarios pass. Rod and bait controls were also inspected
  at 390x844. Catch weights and the 25% forage bait chance are initial tuning.
- Vite reports a large lazy Phaser chunk (~1.19MB raw / 318KB gzip). It loads only
  on preview entry; no warning suppression or global bundle-limit increase.
- The user approved idle v3 and the pond shoreline. Camp prop approval remains
  pending. Tree harvesting, foraging and fishing checks are recorded locally;
  219 unit tests, lint, production build and 19 browser scenarios pass. The
  service-worker/cache scenario passes against the production preview.
- If generation tools or required permissions are unavailable, record that
  explicitly rather than substituting emoji or labeling placeholder art as finished.
- M0 approval is required before starting M1. Experimental M1 PR #64 and M2
  PR #66 were started on stacked branches; they do not establish M0 approval.

## Checkpoint discipline

At each completed task, replace the current-status/next-task entries with reality,
link its issue/PR, record checks actually run and push the checkpoint. Do not store
tokens, credentials, personal save data or machine-specific paths here.
User approval is required before merging/deploying experimental milestones.
