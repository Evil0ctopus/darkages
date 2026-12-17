# Darkages – Project Plan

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
