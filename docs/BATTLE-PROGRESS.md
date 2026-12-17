# Animated battle checklist

## Scope and restart point

Branch: `copilot/animated-battles`, based on `main` plus the separate sprite-cache
fix. Keep this independent of the unfinished scrolling-world M2/M3 branch.
Worktree: `/tmp/darkages-swfix`. The user approved the shared-effect first pass
and requested release on 2026-12-17. Unique skill animations are explicitly
deferred. Current `main`, including the world preview and cache fix, is integrated;
the first pass is deployed. Follow-up PR #69 is also merged and deployed, with
the result-music correction and production animated-sprite URL fix.

Goal: original, readable tactical battles in which allies and enemies stay alive
in idle poses, move between tiles, visibly perform their chosen attack, and react
when it lands. Preserve turn order, combat balance, rewards, and saved games.
Character scale must stay consistent; motion and effects must respect reduced
motion.

## Checklist

- [x] Reproduce a local battle: Knight and Slime sprites render locally.
- [x] Prepare separate cache fix with a stale-sprite regression test.
- [x] Reproduce the live missing-living-sprite symptom in a production build.
- [x] Resolve animated sprite URLs absolutely before placing them in CSS.
- [ ] Verify missing sprites on the live game after that fix is deployed.
- [x] Detect failed battle artwork loads and report them visibly.
- [x] Keep idle loops running without restarting on selection changes.
- [x] Sequence movement, wind-up, travel, impact, and recovery for both sides.
- [x] Show sword slash, travelling arrow, fire projectile, and healing effects.
- [x] Map every existing skill to a shared effect family (first-pass tuning).
- [x] Handle area attacks, buffs, debuffs, counters, deaths, and victory timing.
- [x] Preserve saves during playback; prevent duplicate actions while animating.
- [x] Cover desktop, touch, reduced motion, and saved-battle resume.
- [x] Run focused tests, lint, production build, and browser regression coverage.
- [x] User playtest and approval of the first animation pass (2026-12-17).
- [ ] Further art polish / distinct multi-frame character poses after playtest.

## Current findings

The existing battle renderer rebuilds the entire grid on each interaction. Its
effects are inferred from HP differences, so it cannot reliably distinguish the
chosen skill, an enemy moving then attacking, a non-damaging buff, or an impact
that should happen after a projectile arrives. Existing animation strips derive
idle, attack, and hit frames from approved static art; those are not bespoke
walk or attack drawings.

Production missing-art cause reproduced on 2026-12-17: living sprites put a
relative URL in a CSS custom property. The production stylesheet in `assets/`
resolves it as `assets/sprites/...`, including beneath `/darkages/`; image
preloading and defeated-unit `<img>` tags resolve it relative to the document
instead and succeed. This explains why the preflight checks did not warn and
defeated enemies remained visible. The cache change alone could not fix this.

The fix resolves the sprite directory against `document.baseURI` once and uses
that absolute URL for preflight, CSS animation, static fallback and defeat.
New production browser tests check the actual computed background-image URLs,
decode those exact images, and repeat after movement, impact and turn changes.
Both `/` and `/darkages/` are covered. The unfixed production build requested
`/darkages/assets/sprites/knight_front_anim.png`; the regression failed before
the fix and passed afterward.

The complete integrated validation after the URL fix passes: 224 unit tests,
lint, production build and all 35 browser scenarios. The root and project-path
regressions decode the rendered backgrounds before any kill, after movement,
during hit feedback and after a full enemy turn.

## Next task

The production sprite-path and result-music corrections shipped in PR #69.
The user reports a fresh Edge game works but the existing Chrome copy still has
old rendering. The exact successful Pages artifact was downloaded and tested
locally with a real worker: living sprites render before and after kills,
movement and turns. Direct access to the live hostname fails DNS here, so this
is artifact verification, not a claim of testing the remote site.
The current follow-up adds a save-preserving Settings update/reload button;
publication and verification in that existing Chrome game remain next.
Do not clear browser site data, which contains the save.

Shared procedural effects and existing derived unit strips are integrated; bespoke
multi-frame walking, weapon swings and casting art are still future polish, not
completed work. No new character art has been generated.

Implementation lives in `src/battleUi.js` and `src/battleAnimation.js`.
`aiTurn` optionally reports its real move/skill/turn steps to the presentation
layer without changing the combat outcome. `battlePath` follows the existing
movement BFS, so actors do not visually cross walls or occupied cells.

Projectile and movement playback await the actual Web Animation completion,
not a wall-clock timeout: a browser regression initially exposed effects being
removed before their animation clock finished. The regression now measures
actual projectile displacement and checks that visible HP stays unchanged until
impact.

## Validation and remaining limits

- 190 unit tests in 25 files passed.
- All 16 browser scenarios passed (13 battle scenarios plus 3 existing smoke /
  cache scenarios), including all 47 class/enemy atlases, real projectile
  displacement, movement layering and scale, area damage, buffs, debuffs,
  reflection, death/victory timing, touch, reduced motion and reload mid-action.
- Lint, production build and `git diff --check` passed.
- Inspected a real Black Mage battle in the browser with a fire projectile
  paused halfway between caster and Slime.
- Local common-secret-pattern scan included all modified and new files and found
  no matches. This is not a dedicated secret scanner.
- Coordinated review, standalone review, CodeQL and dedicated secret-scanning
  tools were unavailable. Combat/presentation integration was reviewed directly;
  do not label unavailable automated checks as passed.

Release integration check (2026-12-17): current `main` is merged without removing
the world preview. All 223 unit tests, lint and production build pass. Integrated
browser runs exposed the previously reported world camera-readiness and
service-worker-controller flakes. The camera test passed on rerun; the worker
test remains intermittent. A new arrow-test assertion also proved sensitive to
skipped animation frames under load; it now seeks the real animation endpoints
and verifies the exact 192-pixel trip instead of depending on frame sampling.
Arrow/fire browser checks pass after that test-only correction.

The PR's full CI run passed lint, 223 unit tests, production build and all 33
browser scenarios. Automated review identified premature result audio while a
lethal action was still playing; `sound()` now delays the result flag until
playback completes. GitGuardian's PR check passed. CodeQL remains unavailable.

Remaining after release: bespoke multi-frame character motion, unique skill
effects and pixel-art polish (explicitly deferred by the user); confirmation of
the live missing-art issue after deployment. No M2, M3 or M5 milestone is marked
complete by this work.
