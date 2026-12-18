# Playable-game improvement roadmap

## Direction and boundaries

Expand the existing playable game, not a replacement. Preserve current saves,
inventory, jobs, timed gathering/crafting, grid battles and offline progress.
The experimental scrolling world, roaming encounter and chest work is paused;
those branches are already merged into `main`, but must not be deployed or
extended as part of this work.

The user chose clearer information and deeper skills first, followed by battles
and maps. Deliver small playable updates, record checks and user feedback, and
do not mark a feature released merely because a branch implements it.

## 1. Information and guidance

- [ ] Show exact skill XP, XP remaining and the next activity/recipe unlocks.
- [ ] Show where activities and recipes are available, including locked regions.
- [ ] Explain item sources, crafting uses, equipment effects and upgrade options.
- [ ] Explain disabled actions, missing ingredients and progression requirements.
- [ ] Improve quest guidance and make useful next destinations easy to find.

First bounded implementation: improve the Bag skill overview using current
content and rules. Show XP, next unlocks and a browsable activity/recipe list with
locations and requirements. No new skill mechanics or save migration in this slice.

## 2. Deeper skills, items and production

- [ ] Audit all seven gathering/production skills for gaps and unused rewards.
- [ ] Add meaningful activity and recipe choices, not just larger numbers.
- [ ] Design optional skill specializations with clear tradeoffs and a fair
  respecialization policy before changing saved progression.
- [ ] Add useful tools, materials, consumables and equipment connected to those
  choices; reuse existing content and artwork where appropriate.
- [ ] Improve batch crafting and production controls with explicit input,
  cancellation and offline rules. Preserve reserved inputs and award outputs once.
- [ ] Balance early, middle and late skill progression against actual play.

## 3. Battles and party choices

- [ ] Explain damage/healing, ranges, statuses, turn order, height and flanking.
- [ ] Make job skills, passives, secondary jobs and equipment easier to compare.
- [ ] Add distinct enemy behaviors and encounters that reward different tactics.
- [ ] Expand abilities and meaningful rewards without invalidating existing builds.
- [ ] Improve original attack/casting artwork through the established art pipeline.
- [ ] Verify battle resume, reward persistence, keyboard/touch and reduced motion.

## 4. Maps and regional progression

- [ ] Improve map readability, route highlighting, destination information and
  locked-route explanations.
- [ ] Help players locate resources, recipes, quests, shops and suitable battles.
- [ ] Enrich existing regions with landmarks and distinct activities; review
  mismatched regional content before adding more regions.
- [ ] Improve local exploration within the playable game's existing structure,
  separate from the paused Phaser experiment.
- [ ] Add purposeful regional quests, discoveries and progression links.

## 5. Integration, balance and release

- [ ] Playtest the complete gather -> craft/equip -> battle -> quest -> travel loop.
- [ ] Preserve old saves, export/import, offline caps and exactly-once rewards.
- [ ] Validate focused tests, then relevant full suites and production base paths.
- [ ] Record implemented, tested, user-approved and released status separately.

## Restart checkpoint

Branch: `copilot/playable-game-improvements`, based on `main`.
Implemented on this branch: Bag skill XP, next unlocks, and browsable activity/
recipe locations with skill and region requirements. Not yet user-approved or
released; checklist acceptance remains open. Remaining items above are planned,
not implemented. Continue with item sources and recipe guidance after
the first slice is reviewed; then design deeper skill choices.
See `docs/HANDOFF.md` for the latest checks and publication status.
