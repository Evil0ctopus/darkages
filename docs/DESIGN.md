# Darkages – Design & Reference Guide

Source of truth for direction. Roadmap lives in [PLAN.md](../PLAN.md); art pipeline in [art/README.md](../art/README.md).

## Active design: world overhaul (agreed 2026-12-17)

Current priority supersedes this implementation queue: improve the existing
playable game while preserving its saves, timed activities and tactical battles.
The experimental overhaul is paused. See
[PLAYABLE-GAME-ROADMAP.md](PLAYABLE-GAME-ROADMAP.md).

This section supersedes the original vision below for new development. Existing
systems remain available until replacements are integrated, verified and approved.
Stardew Valley is a reference for direct movement, interaction and a sense of
place, not a source of assets, characters, maps or an exact interface to copy.

### Chest playtest

Named chests can be placed for free in the camp preview, moved with their contents,
and opened from the Build controls to transfer stackable backpack items. Both
sides of each transfer are saved together; a failed write changes neither.
Nonempty chests cannot be dismantled. The generated closed-chest sprite awaits
user review; an open-chest state and crafting from gathered materials remain future work.

### Safe game updates

Settings -> App provides an explicit online check-and-reload action, not an
automatic gameplay interruption. Successfully save before checking the network;
verify fresh HTML and worker activation, then save the latest state before
evicting downloaded Darkages files and reloading. Never clear localStorage or
unregister the worker: save data, preferences and push subscriptions must survive.
Scope cache cleanup to Darkages, retain the refreshed shell for offline reopening,
and report failures without reloading. Unhashed files revalidate the HTTP cache;
hashed build files remain cache-first. Old running tabs need a reload to execute
new code; a Settings button cannot retroactively appear in an already-loaded copy.
No save-format migration is involved.

### Experience and first playable scope

- The world is the primary play surface: top-down movement, camera following the
  player, connected regions, readable paths and physical resource interactions.
  The earlier fixed 7x6 clearing was rejected as too small.
- Use Phaser alongside the existing Vite/JS application. Keep simulation, content
  definitions, saves and DOM menus separate from scene rendering.
- First deliver a spacious personal camp connected to Whisperwood, one playable
  hero and one companion, chopping/foraging, fishing, basic crafting/building,
  and animated encounters with a slime and wolf. Port Haven is the next region,
  not a prerequisite for proving that complete loop.
- Working title: "camp". Players decorate and develop it into a settlement; no
  final settlement name, automatic visual tier upgrade or mandatory survival
  upkeep is implied.
- Preserve inventory, jobs, party progression, quests and equipment where
  compatible. Real-time combat needs an explicit balance pass; do not blindly
  translate turn counts, speed stats or existing encounter difficulty.

### World, controls and interaction

- Smooth movement with keyboard and touch at first. Keep an input-action boundary
  so controller support can follow; do not claim controller support before tested.
- Camera follows within map bounds. World size and zoom must provide meaningful
  exploration rather than show the entire area as a board. In M2, Whisperwood
  itself must span at least three viewport widths and heights at normal desktop
  zoom, with connected paths, off-screen destinations and readable characters on
  a phone.
- Terrain, placed objects and characters use explicit collision footprints. Tall
  trees/buildings draw above a passing character where appropriate.
- Interact with a reachable object in the character's facing direction. Show
  target/prompt and explain failures such as a missing tool, recipe or ingredient.
- Menus, tactical pause, scene changes and lost focus must not leave movement or
  tool input stuck. Simulation and animation timing must be frame-rate independent.
- After the first preview playtest, the user chose an animation yard before
  functional gathering/combat. The next playtest approved the original chop/strike
  artwork but rejected teleporting test controls and swing occlusion. Current
  controls use an axe/sword hotbar and one Action button: walk into range of a
  matching tree/dummy, auto-face it, animate in front of the target and emit one
  contact. Out of range means no swing/hit, with an explanatory hint. Selecting
  tools never moves the player and cancels pending action events. The initial
  preview was feedback-only. The M3 tree slice now persists harvests; practice
  dummy strikes remain feedback-only and do not change health or inventory.
- The user liked the revised controls and requested idle animation, shorelines
  and then active chopping, fishing and placeable camp stations. Four-direction
  idle and textured pond banks were approved in the Dec 17 playtest; pond collision
  follows the bank contour. Persistent three-hit tree chopping is implemented in
  the preview, with one log and one woodcutting XP per contact and ten-minute
  regrowth. One additional axe contact removes a stump permanently without an
  extra reward; its collision and regrowth are removed and its state persists.
  Reachable herb pickups award one herb and 9 foraging XP at the
  animation contact, have a 25% chance of one basic bait, persist their depletion
  and return after ten minutes. Their
  generated pickup icon and four-direction pose are integrated, pending playtest.
  The preview also has a playable fishing loop with generated action poses and
  water effects, pending playtest; placement is not implemented.
- Keep art versions tied to generated file content. The offline worker can
  otherwise return an older six-column walking atlas to eight-column frame code,
  displaying sideways poses while the movement direction is unchanged. Check
  actual loaded atlas dimensions and cover the warm-cache upgrade in the browser.

### Gathering and fishing

- Trees have hit/remaining-resource states, tool swings and wood-chip effects;
  foraging removes a visible pickup. Collected items must be awarded exactly once.
  Resource regeneration uses persisted state rather than reloading for free yields.
- Current foraging uses reachable herb pickups, one herb and 9 foraging XP per
  contact, and ten-minute regrowth. The generated pickup sprite and four-direction
  forage pose sheet are integrated, pending user playtest approval.
- Show transient item and skill-XP gains above the character on successful gathering
  contacts and catches; reduced motion uses static feedback.
- Fishing: aim and hold to cast (or release early) -> wait for bite -> hook -> reel while managing
  tension -> land or lose the fish. Species vary struggle patterns; the player
  chooses an owned rod. Basic bait is optional, found while foraging or purchased
  at a market, and one is consumed and saved when a cast is released. Eligible
  species depend on the pond and skill; skill, Ironbark rod and bait increase the
  odds of higher-level fish. Keyboard and
  held touch controls support the same cast/reel flow. Optional assist is off by
  default; when enabled it auto-hooks and keeps tension safe, but the player still
  reels to land the fish.
- Animate casting, bobber/water response, reeling and catch feedback. Leaving,
  cancelling, pausing and reloading must not duplicate bait, resources or rewards.
  The current fishing session is transient and interrupted sessions award nothing;
  catches and the assist preference persist immediately. Save v9 also preserves
  optional permanent stump removal and migrates older tree timers unchanged. Casts
  target the visible water inside the shore and use charge to determine distance. Generated
  character poses and four-phase bobber/splash effects are integrated, pending
  playtest approval.
- Active gathering is direct play, not a timer with a decorative sprite. Legacy
  idle gathering remains available during the transition; its long-term role must
  be decided before retiring the old UI. Do not silently run both reward paths.

### Player-built camp, storage and crafting

- The first experimental M4 building slice supports placing, moving and
  dismantling tents and campfires using the existing camp-prop artwork. Tents
  cost five oak logs and campfires cost three; moving is free and dismantling
  returns the cost. The outline shows valid/invalid placement. Protected paths,
  scenery, resources and reachable access cannot be blocked, and camp changes
  save atomically. Save v10 adds validated camp objects; invalid camp data stops
  startup without overwriting the save. The cap is 100 objects. This is not
  yet storage, station production, rotation, or the complete M4 milestone.
- Grid-snapped placement with a footprint preview, valid/invalid feedback and
  rotation only for orientations with matching art and collision definitions.
- Begin with a tent, chest, campfire, workbench, paths and a small decoration set.
  Subsequent station unlocks include furnace, anvil, kitchen and alchemy bench.
- Moving owned objects costs nothing. Dismantling returns construction materials,
  but must not duplicate contents, in-progress ingredients or completed products.
- Prevent overlaps and blocked entrances/access routes. Chests are named, hold
  persisted contents and cannot be removed while holding items without an explicit
  safe transfer. Capacity failures are visible and never destroy items.
- Craft at reachable stations. Show recipe requirements, batches, queues and
  production state. Nearby-storage crafting is a later upgrade with a documented
  range and deterministic ingredient consumption, not a first-slice requirement.
- Camp production is the primary new offline loop. Use persisted timestamps,
  explicit input reservations and exactly-once claims. Retain the current 12-hour
  offline cap and 1x offline policy unless a change is intentionally approved by
  the user and documented.
- Crafting finishing challenges are optional and deferred; do not force a minigame
  on every batch. Station animations should visibly distinguish idle and working.
- Companion downtime presence is planned after the core placement/production slice.

### Combat direction

The user has proposed visible roaming enemies that start the existing tactical
battle instead of real-time world combat. The first experimental integration
uses one forest slime: contact saves and starts a one-slime battle; camp has no
enemies. The slime chooses changing random directions and avoids forest obstacles
while remaining away from the camp exit. Victory returns to the forest and
respawns the slime after ten minutes;
flee returns to the forest with ten seconds of safety; defeat returns to camp.
Battle and result saves must not duplicate rewards. This slice awaits playtest;
the real-time slice remains a separate experiment pending broader direction review.

- The experimental M5 vertical slice now starts with a selectable Combat mode
  in the world preview. The player directly controls the Knight; the White
  Healer follows and attacks/heals; one Slime and one Wolf provide target
  behavior. Action attacks, Q uses Shield Bash, X dodges and P toggles pause.
  Simulation is frame-rate independent, damage resolves once at impact,
  interrupted actions are discarded by scene/tool changes, and combat currently
  grants no legacy inventory or quest rewards. Persisted encounter/resume,
  complete art, defeat penalties and balance tuning remain outside this slice.
- Real-time party combat with tactical pause: directly control a hero, switch to
  the companion, and pause to issue commands. Companion behavior must be predictable
  and visible rather than silently spending scarce consumables.
- First slice: Knight with basic attack, block/dodge and one ability; White Healer
  companion with follow, attack and heal; slime and wolf with distinct readable
  attacks. Exact costs, cooldowns and controls are tuned during M5.
- Attacks have wind-up, impact/release and recovery phases. Apply damage once at
  the impact event; projectiles resolve on collision. Interruptions cancel pending
  events. Pause must freeze gameplay and resume without repeated damage.
- Supported actions require idle, movement, action, hurt and defeat animations;
  include weapon/spell effects, telegraphs and target reactions. No unanimated
  ability should ship as a supposedly finished part of this slice.
- Preserve the old tactical battle and in-progress battle saves while the new mode
  is experimental. Decide encounter boundaries, defeat penalties and save/resume
  during combat in M5 before implementing persistence for real-time fights.

### Persistence, art and completion

- Persist map/position, changed resource nodes, placed objects, chest contents and
  production queues through versioned migrations. Validate loaded data and surface
  recovery errors; never overwrite a failed migration with a fresh success-shaped save.
- Support old saves and export/import; switching between legacy and experimental
  entry points must not duplicate rewards or strand the player.
- Generate original art using the saved pipeline, extended for proper directional
  and multi-frame animation. See [art manifest](../art/MANIFEST.md). Frame dimensions,
  origins and event timing must be fixed before producing sheets at scale.
- Verify desktop/touch gameplay, reduced motion, reload/offline behavior and asset
  loading under the deployed `/darkages/` base path.
- User approval of the integrated slice is required before broad content expansion
  or replacing the live experience. No overhaul runtime or new art exists at M0.

## Historical design and implementation reference

The sections below describe the original idle/tactical game. Their vision,
animation assumptions and historical content counts do not override the active
overhaul above. Data-format and mechanics references still apply to legacy mode.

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
