# Darkages – Design & Reference Guide

Source of truth for direction. Roadmap lives in [PLAN.md](../PLAN.md); art pipeline in [art/README.md](../art/README.md).

## Vision
**StepCraft's RPG loop + a tactics job system, driven by time instead of steps.**
- From StepCraft (Android): world map of towns/areas, travel between them, idle gathering skills (woodcutting, mining, fishing, foraging), crafting (smithing, cooking, alchemy), inventory, skill levels, and its chunky colorful pixel-art look. Steps are replaced by **real time**: travel and actions take minutes and keep progressing while the tab is closed.
- From Final Fantasy Tactics (mechanics/feel only): recruitable characters with **jobs/classes**, tile-grid battles with speed-based turn order, move + act, job unlock tree (reach level X in a base job), secondary jobs lending skills, equipment.
- **Merged loop:** gather/craft with idle timers -> forge gear and brew items -> recruit & level jobs -> travel to harder areas -> tactical battles -> loot feeds crafting.

## Pillars
1. **Time is the currency.** Timestamps (`startTime` + `duration`), never `setInterval` ticks. Speed multiplier x1/x2/x10 is official.
2. **Crafting matters in combat.** Class recruit costs, gear and potions come from gathered materials; battles drop materials.
3. **Jobs are the progression spine.** Unlocks, secondary jobs and (later) skill learning.
4. **Short sessions, deep planning.** Check in, queue actions/travel, run a tactical fight, leave.
5. **Original IP only.** Mechanics are fair game; no named characters, creatures, skill names or traced/recolored art. ("Recruit", not "Squire".)

## Art style guide (reference: `art/sprites/*.png`, `art/concepts/*.png`)
- Chunky pixel art, bold dark outlines, saturated palette, readable silhouettes, front-facing standing poses plus back view for battle.
- Class sprites: one dominant color/identity per job (Knight blue+gold armor, Archer green hood, Monk orange gi, Thief purple hood, Black Mage purple wizard hat, White Healer white+gold, Lancer silver+blue plume, Alchemist goggles+potions). New jobs must be distinguishable by silhouette and palette at 64px.
- Enemies: transparent background, one clear creature per cell. Tiles: 128px, 3 per biome (floor A, floor B, obstacle); biomes: grass, forest, marsh, ruins, keep, crypt.
- Pipeline: generate sheet -> `art/sprites/*-vN.png` -> slice with `tools/*.py` -> `public/`. Sheet layouts are in `art/README.md`. All art is AI-generated and ships as the final art (nothing is hand-painted); keep `art/LICENSES.md`-style records for anything licensed.

## Current state (what exists)
- **Stack:** Vite + plain DOM/JS, vitest, JSON-driven data (`data/`), localStorage saves. Modules in `src/`: `time`, `gather`, `craft`, `equip`, `party`, `battle`, `battleUi`, `save`, `main`.
- **World (6 locations):** Port Haven, Whisperwood, Sunken Ruins, Ashen Keep, Gloomfen (marsh), Hollow Crypt; timed routes, painted map.
- **Skills (7):** woodcutting, mining, fishing, foraging, smithing, cooking, alchemy; tiered activities with level reqs.
- **Jobs (24, see step 7):** Knight, Archer, Monk, Thief, Black Mage, White Healer (start); Lancer (Knight 3), Alchemist (White Healer 3); Paladin (Knight 4), Ninja (Thief 4), Berserker (Monk 4), Sage (Black Mage 4). Each has 1-2 skills.
- **Combat:** 8x6 grid, speed turn order, move + skill, enemy and healer AI, walls per encounter, XP/loot, battle save/resume. Presentation sequences movement, wind-up, projectiles, impacts and recovery for both sides. Unchanged cells retain their idle loops. HP bars and reactions update at impact; the fully resolved action is saved before playback, so reload does not replay damage. Controls are locked during playback, and victory waits until the final impact/death animation finishes. Reduced motion uses static impact feedback without travel. Missing sprite requests produce a visible warning and use static art where available. See [battle progress](BATTLE-PROGRESS.md) for scope, remaining polish and live diagnosis.
- **Enemies (9) / encounters (10):** slime, wolf, bandit, bandit archer, golem, bat, skeleton, wraith, drake (Ember Drake boss).
- **Gear:** weapon + armor slots, 6 items (copper/iron/bone/spirit). Secondary job lends donor skills at Lv2.

## Gaps vs. the vision (what to build)
| Gap | Why it matters |
|---|---|
| Only 1-2 skills per job, all damage/heal | FFT-style jobs need skill variety: buffs/debuffs, status, AoE, reactions |
| Skills are fixed, not learned | Job points / learn-by-use makes jobs and secondary jobs meaningful |
| Few gear slots/items | Need accessory slot, per-job weapon types, more tiers |
| No terrain height/facing/line of sight | Core tactics depth (optional, later) |
| No story/quests/goals | Direction for the idle loop |
| Little StepCraft-style progression | Gathering tiers per location, shops/market, daily-style tasks, offline summary |
| Only 4 gathering activity types per area | More resources, rare finds, tools affecting speed |
| Art is AI-generated (final); walk/attack are code animations | Accepted: no hand-drawn frames planned |
| ~~Class selection limited to recruit~~ | Done: squad of 4 chosen from all recruits, custom names (`src/party.js`) |

## Roadmap (ordered; each step is shippable with tests)
1. **Skill system v2 (DONE):** status effects (buff/debuff/poison/stun), AoE and self skills, new skill type handling in `battle.js` + AI; add 2-4 skills per job in `data/classes.json`.
2. **Job points & skill learning (DONE):** earn JP in battle, learn skills per job, equip primary + secondary skill set.
3. **Equipment depth (DONE):** accessory slot, more tiers/recipes (steel, bone, spirit), job weapon restrictions.
4. **StepCraft economy (DONE):** tool upgrades (faster gathering), rare drops, shop/sell, offline "while you were away" summary, more activities per area.
5. **Quests & story (DONE):** quest data file, per-location goals, unlock gating of routes/jobs, boss milestones.
6. **Tactics depth (DONE):** terrain height, facing/back attacks, status zones, more enemy AI types.
7. **More jobs (DONE):** Duelist, Chronomancer, Conjurer, Minstrel, Earthshaper, Seer (original names/skills). They reuse existing weapon types and unlock from base jobs (Knight 4, Black Mage 5, White Healer 4/5, Thief 3, Monk 3). A second batch adds Warden (Lancer 4), Hexer (Alchemist 4), Ranger (Archer 3), Druid (Archer 5), Gladiator (Monk 5), Artificer (Alchemist 5): 24 jobs total.
8. **Art & polish (DONE: AI-generated art is final; synthesized audio in `src/audio.js` with a mute toggle, and arrival notifications in `src/notify.js` are done; balancing pass: crypt enemies and the Drake retuned, Crypt Lord's Court made harder (two golems; bare parties lose at level 3-4), gates guarded by `test/balance.test.js`; Thief, White Healer, Archer and Artificer buffed so a level 3 pair of any job with a partner support beats the Slime Swarm; walk/attack motion is animated in code):** audio, balancing pass, notifications for arrivals.

## Skill data format (`data/classes.json`, `data/enemies.json`)
`{ name, type: attack|heal|buff|debuff, range, mult?, magic?, aoe?, status?: { kind, turns, amount } }`
- `range` 0 = self only; `aoe` N = also hits units within N tiles of the target (same side as target).
- Status kinds: `atk_up/atk_down/def_up/def_down` (stat +/- amount), `poison` (dmg/turn), `regen` (heal/turn), `stun` (skip turn). Re-applying refreshes rather than stacks. Statuses tick down at the end of the afflicted unit's own turn (a self-buff of 3 lasts the casting turn plus 2 more).
- Skills with a `jp` cost are learned (member `jp` pool, `learned` list); skills without `jp` are innate. Victory awards JP (`encounter.jp`, default xp/3) to members who fought. A secondary job lends the donor member's innate + learned skills.
- Append new skills after existing ones; AI uses the first `attack` skill as its main attack and casts support skills only while approaching.

## Equipment format (`data/equipment.json`)
`{ slot: weapon|armor|accessory, type?: weapon type, atk?, def?, hp?, spd?, move? }`. Weapons need a `type` and a job can only equip types in its `weaponTypes` (classes.json): sword, fist, dagger, bow, staff, spear. Armor and accessories fit any job.

## Economy (`data/economy.json`)
- `state.gold`: earned by selling items (`sell` prices) at market towns (`shopLocations`: Port Haven, Ashen Keep) and from battle victories (`encounter.gold`, default xp/3).
- Market sells basic goods (`buy`) and gathering tools (`tools`: gold + materials). The best owned tool per skill multiplies activity duration by its `speed` (0.8 copper, 0.6 iron).
- Activities may have `rare: { item, chance }`, rolled once per completed cycle; rare items are sell-only valuables.
- Returning after 60s+ away shows a "While you were away" summary (`src/away.js`).
- Every gatherable, craftable or gear item must have a sell price (guarded in `test/economy.test.js`).

## Quests (`data/quests.json`)
- Quest: `{ name, at (turn-in town), story, requires?: [ids], objectives, rewards: { gold, items }, unlocks? (display), ending? }`. A quest is available once its `requires` are done; claim it in its `at` town when all objectives are met.
- Objectives: `deliver {item, qty}` (consumed), `defeat {encounter, count}` (from `state.stats.wins`), `party {count}`, `skill {skill, level}`.
- Gating: a location `requires` a quest id to be travelled to (Keep: road_to_keep, Crypt: fen_whispers); a class `quest` id gates recruiting (Paladin, Ninja, Sage). `test/quests.test.js` checks the whole chain stays completable (no softlocks).
- Chain: A Hungry Harbor -> Muster -> Wolves / Ruin Tools -> Road to Keep / Fen Whispers -> Keep Siege / Bones Below -> Ember Drake (ending text).

## Tactics depth
- **Height:** encounter `heights: [[x, y, h]]` (default 0). A unit climbs at most 1 height per step (`JUMP`). Attacking from higher ground is +10% per level (max +/-2).
- **Facing:** units turn toward their last move or attack. Hits from behind do x1.3, from the side x1.15. Hover a target to preview damage and flank.
- **Zones:** encounter `zones: [[x, y, kind]]`; `mire` (-2 HP) and `flame` (-3 HP) hurt, `spring` heals 3 at the start of the standing unit's turn.
- **Enemy `ai`** (enemies.json): `brute` (default, best damage), `sniper` (max range, high ground), `assassin` (flanks, frail targets), `guardian` (holds position until a foe is in reach). All AI avoid harmful zones.
- `test/battle.test.js` checks every encounter's terrain is valid and every open tile is reachable (no cliff-locked areas).

## Conventions
- Content is data-first (JSON in `data/`); logic in `src/`; add tests in `test/` (`data.test.js` guards integrity).
- Run `npm test` before every commit; keep PLAN.md milestones in sync.

## Roster
Recruits can be benched or added to the squad (max 4, at least 1; `state.squad`, unset = first recruits). Benched members still lend secondary skills. Members can be given a custom name (max 16 chars, markup stripped).

## Damage formula
`damage = max(1, round(atk * mult * K / (K + def)))` with `K = DEF_SCALE` (8 in `src/battle.js`); magic uses `floor(def / 2)`. Ratio defense keeps gear useful without ever reducing hits to 1. Retune with AI-vs-AI simulations and keep `test/balance.test.js` passing.
