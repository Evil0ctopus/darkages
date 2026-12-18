# Darkages gameplay roadmap

This is the progress list for making Darkages a connected exploration, camp and
tactical RPG. Update it when work is implemented, tested and playtested; a checked
item does not by itself mean the entire milestone or its artwork is approved.
For the detailed implementation checkpoints see [PLAN.md](../PLAN.md) and
[HANDOFF.md](HANDOFF.md).

## Direction

The desired loop is: leave a safe camp, explore connected areas, gather and mine,
encounter enemies, fight tactical battles, and return home to build, craft and
prepare for the next expedition. Existing saves and the legacy game must remain
usable during the transition.

Stardew Valley is a reference for exploration, gathering, mining and crafting;
Rune Factory for connecting home, resources and adventure; and Final Fantasy
Tactics for party jobs and grid battles. Use original Darkages art, maps, names,
characters and UI, not copied assets or an exact recreation.

## Current progress

- [x] Legacy game has map travel, timed gathering and crafting, mining, quests,
  equipment, shops, party jobs and grid-based tactical battles.
- [x] Opt-in scrolling preview has connected camp and Whisperwood maps, movement,
  tree chopping, herb gathering, fishing and saved world progress.
- [x] Initial camp building supports placing, moving and dismantling tents and
  decorative campfires. The user liked this first slice; storage and functional
  stations are not included.
- [x] Legacy tactical battles have shared movement and action effects. Distinct,
  bespoke multi-frame swings and casts are still needed.
- [ ] Integrate the legacy systems into a complete, physically explorable loop.
  Their presence in the legacy game does not mean they work in the new world.

An experimental real-time combat slice from PR #73 is merged into the opt-in
preview.
The user observed that its fighters appear to bump into one another without clear
sword or spell animation, and suggested roaming enemies that trigger the existing
turn-based battle instead. The experiment still needs review and user playtesting;
do not treat it as approved for deployment. The tactical-encounter approach
below is the current proposal, not a claim that the real-time design has already
been replaced.

## 1. Explore and return home

- [ ] Keep camp safe from roaming enemies and encounters.
- [ ] Add visible enemies to dangerous areas such as Whisperwood, with clear,
  fair approach and movement behavior; keep the camp exit usable.
- [ ] Start a separate tactical battle when the player contacts an enemy.
- [ ] Return to the correct world and position after battle; define and implement
  victory, fleeing, defeat, enemy respawn and protection from immediate retriggers.
- [ ] Handle battle saves, reloads and rewards exactly once, including interrupted
  transitions; preserve old saves and existing rewards.
- [ ] Playtest the complete camp -> forest -> encounter -> battle -> return loop.

## 2. Interact and gather

- [x] Preview supports chopping, foraging and fishing with persistent rewards.
- [ ] Show a clear reachable target and context-sensitive interaction prompt.
- [ ] Select an appropriate owned tool for a targeted tree, rock or other resource
  when the player uses Action; explain missing tools and other failures. Avoid
  starting an unwanted action merely by walking against an object.
- [ ] Add physical rocks and ore nodes, pickaxe interaction and mining rewards,
  using existing items and skill progression where appropriate.
- [ ] Make resource depletion, regeneration and rewards safe across reloads;
  prevent the old idle and new active paths from awarding the same work twice.
- [ ] Provide equivalent usable keyboard and touch interactions.

## 3. Build, store and craft

- [x] Place, move and dismantle initial camp objects with placement validation.
- [ ] Add named, persistent chests with safe transfers and removal rules.
- [ ] Add functional campfire and workbench interactions and clear recipe,
  ingredient and output information.
- [ ] Add a furnace for turning mined ore into bars, then use materials to make
  useful tools, equipment and supplies; reuse existing recipes where appropriate.
- [ ] Support reliable station production, saved inputs and exactly-once claims,
  including offline progress and interrupted saves.
- [ ] Add further stations, decorations and upgrades after the initial loop works.

## 4. Map, places and progression

- [x] Existing legacy map includes Port Haven, Whisperwood and additional regions,
  with routes, activities and quest progression.
- [ ] Give the explorable world readable paths, landmarks, destinations and a map;
  connect additional regions without making travel confusing or tedious.
- [ ] Bring Port Haven's shops, quests and characters into the explorable world.
- [ ] Add a mine or cave with discoverable resources, enemies and meaningful
  progression; decide the layout, access and checkpoints during design.
- [ ] Connect gathering skills, tool and equipment upgrades, party jobs, quests
  and new routes so each activity has a useful purpose.
- [ ] Explore optional longer-term additions such as farming, more townspeople,
  shortcuts and further regions after the core loop has been playtested.

## 5. Tactical battles and presentation

- [x] Legacy battles have a grid, movement, skills, enemy AI, terrain, facing,
  rewards and shared action effects.
- [ ] Connect roaming world encounters to the existing party, battle system,
  quest progress and rewards without duplicating them.
- [ ] Create and review original directional walking, weapon swing, casting,
  enemy movement, hurt and defeat animations.
- [ ] Synchronize damage or healing with visible impact, including clear
  projectiles, reactions and reduced-motion alternatives.
- [ ] Balance early encounters, party progression and equipment through playtest.

## 6. Integration and release

- [ ] Agree how active exploration coexists with legacy timed and offline play;
  keep existing progress and avoid silent duplicate rewards.
- [ ] Verify save migration, export/import, interrupted actions, offline production,
  keyboard and touch, reduced motion and deployed base-path asset loading.
- [ ] Playtest the integrated explore -> gather/mine -> fight -> build/craft ->
  save/reload loop before expanding broadly or replacing the legacy experience.
- [ ] Update this list, the detailed plan and handoff after each milestone;
  record what was tested and what the user has actually approved.

## Reference reading

- [Stardew Valley: Mining](https://stardewvalleywiki.com/Mining)
- [Stardew Valley: Crafting](https://stardewvalleywiki.com/Crafting)
- [Stardew Valley: Monsters](https://stardewvalleywiki.com/Monsters)
- [Rune Factory 4 Special guide](https://www.thegamer.com/rune-factory-4-special-guide-walkthrough/)
- [Final Fantasy Tactics gameplay](https://strategywiki.org/wiki/Final_Fantasy_Tactics/Gameplay)
