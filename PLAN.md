# Darkages – Project Plan

## Tactical world encounter checkpoint

The user asked to explore a broader gameplay loop and proposed visible roaming
enemies that trigger the existing tactical battle. The experimental forest
slime integration on `copilot/forest-tactical-encounter` is the first slice:
camp stays safe, and battle victory, fleeing and defeat return to the world.
It awaits user playtesting and does not complete M5 or the whole gameplay loop.
PR #73's real-time experiment is merged but unapproved for deployment. The
broader progress list is in [docs/GAMEPLAY-ROADMAP.md](docs/GAMEPLAY-ROADMAP.md).
Earlier real-time plans below remain experimental where they conflict with this
checkpoint.

## Camp chest playtest

The next M4 slice adds placeable, named storage chests. The user chose free
placement for this playtest; gathering materials and crafting the chest are
future work. A generated closed-chest sprite replaces the rejected procedural
placeholder; the new artwork awaits user review.
This branch builds on the unmerged tactical encounter branch and requires it.

## Active roadmap: explorable world and player-built camp

The user approved this direction on 2026-12-17. This section supersedes the
historical idle/tactics direction below for new development; it does not describe
features already shipped. Design: [docs/DESIGN.md](docs/DESIGN.md).
Restart checkpoint: [docs/HANDOFF.md](docs/HANDOFF.md).
Art requirements: [art/MANIFEST.md](art/MANIFEST.md).

The shipped 7x6 Whisperwood clearing is not the target experience. Build a
scrolling world with direct character control, physical interactions, playable
fishing, a placeable camp and fully animated party combat with tactical pause.
Preserve the existing game during the transition.

| Milestone | Dependencies | Acceptance gate | Status |
|---|---|---|---|
| M0: Durable plan | None | Design, task issues, art manifest and restart instructions pushed together | Recorded and merged |
| [M1: World foundation](https://github.com/Evil0ctopus/darkages/issues/57) | M0 | Opt-in Phaser scene; scrolling camera; keyboard/touch controls; collision; animation events; safe saves | Implemented and merged |
| [M2: Connected playable world](https://github.com/Evil0ctopus/darkages/issues/58) | M1 | Spacious camp and forest connected by walkable exits; coherent original terrain and directional character art | Implemented and merged; camp prop approval remains open |
| [M3: Gathering and fishing](https://github.com/Evil0ctopus/darkages/issues/59) | M2 | Physical chopping/foraging and a complete cast/bite/tension/catch loop; resources and rewards persist correctly | Implemented in merged preview; remaining art/playtest review is open |
| [M4: Camp and production](https://github.com/Evil0ctopus/darkages/issues/61) | M2 | Place/move/dismantle objects; safe chests; functional stations; timestamp-based production | In progress: initial tent/campfire placement slice; storage and production remain |
| [M5: Combat vertical slice](https://github.com/Evil0ctopus/darkages/issues/62) | M1, M2 | One controllable hero, one companion, slime and wolf; tactical pause; all supported actions animated | In progress: bounded real-time movement, attack, dodge, Shield Bash, healer follow/heal and pause |
| [M6: Integration and expansion gate](https://github.com/Evil0ctopus/darkages/issues/60) | M3, M4, M5 | Explore -> gather/fish -> build/craft -> fight -> save/reload works on desktop and touch; user playtest accepted | Not started |

M3, M4 and M5 do not depend on one another, but must share the world, input,
animation and save contracts from M1/M2. Implement in that order unless the user
reprioritizes. Do not generate the full 24-job roster before the slice is accepted.
M6 integrates and playtests the combined loop; broad content expansion begins
only after user approval of that slice.

### User-prioritized legacy improvements

The user reprioritized small legacy-game progression tasks while the world
overhaul remains in progress. Issue #81 adds level-gated Woodcutting activities
using existing log items, and
[issue #83](https://github.com/Evil0ctopus/darkages/issues/83) adds level-gated
Foraging activities using herbs, mushrooms and existing Glowcaps. These tasks do
not alter or replace the opt-in physical-gathering preview or change the M3-M6
acceptance gates.

### User-prioritized legacy improvement

The user reprioritized a small legacy-game progression task while the world
overhaul remains in progress: [issue #81](https://github.com/Evil0ctopus/darkages/issues/81)
adds level-gated Woodcutting activities using existing log items. This task does
not alter or replace the opt-in physical-gathering preview or change the M3-M6
acceptance gates.

### Current checkpoint and next task

Current task: the initial M4 camp-building slice on
`copilot/camp-building-foundation`. Tent and campfire placement, movement and
dismantling are implemented with save v10; they use existing art and are not
functional stations. Storage, production and real-time combat remain.
PR #70's update recovery is merged and deployed after a successful CI rerun.
The user confirmed the battle fix works in their existing game. PR #71 contains
the merged browser-test stabilization fix. The camp PR is approved and is being
resolved for merge after the test fix. The next implementation target is M5
real-time combat, while M4 storage and station production remain separate work.

Shipped legacy battle release follow-up (PR #69): fix production CSS sprite URL resolution
(living units requested `assets/sprites/` while defeat images used `sprites/`)
and final-impact music timing. Reproduced and regression-covered at both root and
GitHub Pages `/darkages/` paths. See `docs/BATTLE-PROGRESS.md`; distinct skill
animations remain deferred and M5 is not complete. The exact deployed artifact
renders correctly locally; direct live-site DNS is unavailable in this session.

The foundation branch adds a lazy-loaded Phaser 3.90.0 sandbox, data-defined
96x72-tile proving ground, continuous camera-follow movement, keyboard/held touch
controls, collision, an animation-event probe and version-5 saved preview position.
Legacy travel, combat and rewards remain separate. Existing art is explicitly
temporary; no gathering/building/combat gameplay is implemented in this sandbox.

M2 has connected camp/forest maps, fixed camp scenery, safe transitions and v6
map-position migration. In response to the first user playtest, the user selected
an animation yard before functional gathering/combat. A second playtest liked the
chop/strike artwork but requested physical hotbar controls and fixed layering.
The preview now has Axe/Sword selection and one Action button, matching target
range checks, auto-facing directional swings and front-of-target action rendering.
Tool selection and Action never teleport the player; too far means no swing/hit.
The walking-direction glitch was reproduced as a stale cached six-column sheet
used by eight-column frame code; content-versioned asset URLs and loaded-layout
checks address it. Eight-frame distance-driven walking, quieter ground/path edges,
camp scenery and connected maps remain. At the user's choice the prototype originally granted no resources or XP. M3 now
adds persistent tree harvesting, optional permanent stump removal, reachable herb
foraging and playable fishing. Item and XP rewards briefly appear above the player.
Fishing includes selectable owned rods, optional basic bait from markets or
foraging (spent at cast release), and skill/rod/bait-weighted fish selection.
Fishing includes visible-water pond targeting,
held/full-charge or early-release casting and reeling, bite/hook/
tension/catch-or-loss states, fish rewards, and saved assist preference (off by
default; when enabled, it auto-hooks and keeps tension safe while still requiring
reeling). In-progress casts/fights are transient and never grant rewards when
interrupted; catches are saved immediately. Save format v9 carries the assist
setting and permanently removed stumps in the shared persisted resource
state. Dummy strikes remain feedback-only. Placement and real-time battle are not
implemented. The user approved the four-direction idle sheet and textured pond
shorelines in the Dec 17 playtest; camp prop approval remains pending. Generated
forage/fishing action sheets are integrated. After the
user reported an off-model fishing character, a replacement was generated using
the approved knight artwork as reference; the user likes it for now, with further
refinement possible later. After being asked to playtest stump removal and fishing,
the user said they liked it; foraging art still needs review. Desktop
and phone visual inspection corrected missing herb textures and premature
tree-stump rendering; reduced-motion fishing effects now stay still. The user
accepted the character-to-tree scale but found the stump too large; its visible
size and the damage-frame proportions have been corrected, and the user said the
proportions look good. Use the character/tree
relationship as the reference when reviewing other world objects. See
`docs/HANDOFF.md` and `art/MANIFEST.md`.

### Checkpoint and release rules

Each task needs a pushed commit, an updated issue and a handoff entry. Keep work
in reviewable PRs. Passing automated checks is necessary but does not mean the user
has approved the feel or artwork. No automatic live replacement of the old game.

## Historical shipped roadmap

The following records the original game and earlier milestones. Counts and
status statements are historical, not an inventory of the current code.

A browser, time-based idle/tactical RPG. Heavily inspired by StepCraft's gameplay loop and pixel-art style, and by tactical job-system RPGs, but with original names, characters, art and world.

## Active battle presentation work

The saved checklist, implementation status and exact restart point are in
[`docs/BATTLE-PROGRESS.md`](docs/BATTLE-PROGRESS.md). This work is separate from
the scrolling-world M2/M3 branch and does not change combat balance.

## Core idea
- StepCraft-style loop: map locations, travel, gathering, crafting, combat, skills.
- Real-world steps are replaced by **time**. Travel and actions take X minutes.
- Tactical RPG job/class system (original classes, carry-over skills, unlock tree).

## Time system
- Store `startTime` and `duration`; compute progress from `Date.now()`. Never use `setInterval` ticks (background tabs get throttled).
- Works offline / with closed tabs.
- Clock cheating is accepted (single-player). Provide an official **speed multiplier** (x1 / x2 / x10) as a setting or consumable: `progress = (now - startTime) * multiplier`.
- Optional: Notifications API / service worker for arrival alerts.

## Legal / IP rules
- Game mechanics (job systems, tile tactics, turn order) are fine to draw on.
- Do NOT use: named characters, trademarked creatures/names (Chocobo, Moogle, Cid, etc.), exact skill names, or any traced/ripped/recolored sprites.
- Use generic or original names (e.g. "Recruit", not "Squire").
- All art must be original or properly licensed (Kenney, OpenGameArt, itch.io, commissions). Keep license records in `art/LICENSES.md`.

## Classes (initial 8)
Knight, Archer, Monk, Thief, Black Mage, White Healer, Lancer, Alchemist. Later jobs are built under original names: Ninja (Ninja), Duelist (Samurai-style), Chronomancer (Time Mage-style), Conjurer (Summoner-style), Minstrel (Bard-style), Earthshaper (Geomancer-style), Seer (Oracle-style). Then Warden, Hexer, Ranger, Druid, Gladiator, Artificer (24 jobs total). See `data/classes.json`.
Concept sheet: `art/concepts/classes-v1.png`.

## Art direction
Chunky pixel art, bold dark outlines, saturated palette, front-facing standing sprites (StepCraft-like feel, original designs).

## Tech
Vite + Phaser (or plain DOM/Canvas), JSON data-driven content, localStorage saves.

## Milestones
1. Concept art + first sprite sheet for classes (done: v1, needs cleanup into per-frame sprites)
2. Scaffold: Vite app, map with locations (done, DOM instead of Phaser for now)
3. Timestamp-based travel + speed multiplier + save/load (done)
4. Skills: gathering + inventory (done); crafting (done)
5. Tactical combat (done: 8x6 grid, speed turn order, move+skill, AI, XP/loot) and job unlocks (Lancer/Alchemist unlock at Lv 3 via XP)
5b. Done: equipment (forged weapons/armor, stat bonuses), secondary jobs (donor class Lv2 lends skills), enemy sprites, hit/lunge/walk/death/float-number animations, battle state saved/resumed on reload, healer AI, keep_gate rebalanced (6 foes; needs forged iron gear or ~Lv9)
6. Final art, balancing, polish 
5c. Done: Gloomfen + Hollow Crypt, 4 new enemies (bat, skeleton, wraith, drake), 5 encounters incl. Ember Drake boss, bone blade / spirit cloak gear, data-integrity tests
5d. Done: 4 more classes (Paladin, Ninja, Berserker, Sage; unlock at Lv 4 of their base class), per-biome battle terrain tiles (6 biomes), painted world map
(art decision: the AI-generated sheets are the final art; nothing is hand-painted, and replacing it is optional future work)

## Direction
See [docs/DESIGN.md](docs/DESIGN.md) for the vision (StepCraft look + loop with time instead of steps, merged with a tactics-style job system), current-state audit, gaps and the ordered roadmap (skill system v2 is done; job points & skill learning done; equipment depth done; StepCraft-style economy done; quests & story done; tactics depth done; more jobs done (18 jobs); art & polish: arrival notifications and synthesized sound effects done; crypt enemies and the Ember Drake retuned from AI-vs-AI simulations; the AI-generated art ships as final, so step 8 is complete).

## Maintenance
Post-roadmap work: `main.js` split into `src/ui/*` view modules, save-storage, UI render and playthrough tests, installable PWA with offline cache, a Settings tab, keyboard play (tabs and battles), mobile tab fixes, and more events, achievements, optional fights and quests. Open work is tracked in GitHub issues.

## Endgame
Gear tiers (mithril, dragonbone, starforged), rolled rarity and affixes, rifts (scaling endless dungeon fed by boss keys), 2/3-piece sets, legendary powers, enchanting and the Mystic, paragon levels past level 30 and permanent ascension perks. All shipped; see the closed endgame issues.

## Status (updated 2026-12-14)
Live: https://evil0ctopus.github.io/darkages/ (GitHub Pages). All PRs #25-#36 are merged and every issue is closed.

Done since the endgame phases:
- Daily/weekly goals, gzip share codes with file download/import, cloud save through a private GitHub Gist (token in the browser)
- Service-worker arrival alerts (best-effort when the tab is closed)
- Refactor: enemy AI in `battleAi.js`, hero select in `ui/heroSelect.js`
- Accessibility and mobile polish: tab roles, global reduced motion, responsive battle grid
- Starfall Spire: post-game location (needs The Ashen Gauntlet), Star Wisp, Spire Warden, Void Seraph boss, "Fallen Starlight" quest, starstone mining, new biome art/music/ambience
- Icons for all 72 items, ingredients and tools (shown in gather, craft, shop and bag views)
- Emberfall Caldera: new post-Spire region (needs "Fallen Starlight"), Cinder Imp, Magma Colossus, Caldera Tyrant boss, emberstone mining, ember gear and set, "Heart of the Caldera" quest, new biome art/music/ambience
- Rifts: rotating floor modifiers (Inferno, Mire, Sanctuary, Armored, Swift, Frenzied, Brittle, Bountiful) that reshuffle every week, and rotating bosses (Ember Drake, Void Seraph, Caldera Tyrant)
- Balance probe: `npm run sim` prints win rates per encounter, gear tier and level, plus rift floors. Finding: the AI-controlled party cannot pass the floor 10 Void Seraph (times out) or the floor 15 Tyrant even at level 30 in ember gear; check with a human before tuning
- Art: icons for all 27 achievements and the 6 ascension perks; world map repainted with the Spire and Caldera, icons for every location, rift key and ember items, bigger bag icons

Deploy note: pushes made from the Copilot session stop at "action_required", so run the workflow by hand: `gh workflow run deploy.yml --ref main` (or approve the runs in the Actions tab).

Still to do / ideas:
- Hand playtest in a real browser: jobs, ascension, offline cap, Starfall Spire difficulty, map node position (74,70) on the existing map art
- Cloud save is untested against live GitHub; add a conflict check if two devices upload
- Closed-tab alerts need a push server to be reliable
- More content: further regions past the Caldera, more rift modifiers and bosses
- Balance pass on ascension perks and paragon levels after real play

## Effort estimate
Prototype (map, travel timers, saves): a few days. Skills/crafting/combat: a few weeks. Art and balance: ongoing.
