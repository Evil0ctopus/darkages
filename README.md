# Darkages

Current development priority: expand the existing playable game while preserving
saves and core rules. Track progress in
[the playable-game roadmap](docs/PLAYABLE-GAME-ROADMAP.md); experimental world
work is paused. The Bag skill overview shows exact XP, next unlocks, and where
activities and recipes are available.

Time-based pixel-art tactical RPG for the browser. Travel, gather, craft and fight tile-based battles while the clock runs, even with the tab closed.

**Play:** https://evil0ctopus.github.io/darkages/

## Screenshots
| World map | Frostveil Reach | Battle | Rift supplies |
|---|---|---|---|
| ![World map with Frostveil Reach](docs/screenshots/world-frostveil.png) | ![Frostveil Reach location](docs/screenshots/frostveil-reach.png) | ![Animated battle sprites](docs/screenshots/battle-frostveil.png) | ![Rift floor with supplies](docs/screenshots/rift-supplies.png) |

## Features
- **Time, not steps:** trips, gathering and crafting use timestamps, so progress continues offline (credited for up to 12 h) with a "while you were away" summary. Speed x1 / x2 / x10.
- **Tactical battles:** grid combat with speed-based turns, terrain height, facing, status effects and enemy AI types.
- **24 jobs:** recruit, level and unlock jobs, learn skills with job points, borrow a secondary job's skills, unlock passives.
- **Economy and crafting:** gathering skills, tool upgrades, forged gear, shops, rare drops, and Woodcutting tiers unlocked at levels 5 and 8.
- **Whisperwood exploration:** move your lead character around a small clearing, gather beside trees and herbs, or fish at the pond. Existing idle gathering and world-map travel still work.
- **Quests, events, achievements and ascension** for long-term goals.
- **Rift:** endless floors with rotating bosses; cook and brew supplies (feast, wards, draught) to prepare. Beyond the Caldera lies **Frostveil Reach** and the Glacial Wyrm.
- **Animated battles:** persistent idle loops and sequenced movement, wind-up, travelling projectiles, impact and recovery. Shared effects distinguish slashes, arrows, fire/ice/magic, healing and support; existing unit frames come from `tools/make_frames.py`. Progress and remaining art work: [battle checklist](docs/BATTLE-PROGRESS.md).
- **Alerts:** local arrival notifications, plus optional closed-tab push alerts through a small Cloudflare Worker, see [worker/README.md](worker/README.md).
- **Installable (PWA)** and playable offline after the first load. Saves live in `localStorage`; use Export / Import to back them up.

If an existing game seems stuck on old artwork or code, use **Settings → App →
Check for updates & reload** while online. It saves current progress, checks for
fresh files, refreshes only Darkages' downloaded caches and reloads. Heroes, items,
progress, preferences and notification subscriptions are kept; this is not Reset.
If saving or the update fails, an explanation appears without reloading.
Close other old game tabs too: already-open tabs keep running their loaded code.
For a copy too old to have this button, close it and reopen the same game address
with a fresh query, such as `?v=refresh-1`, once online. Do not clear site data:
that would delete this browser's save. Chrome and Edge have separate saves.

Keyboard: keys `1`-`6` switch tabs; in Whisperwood's Explore view use arrows or WASD to move (touch movement buttons are also available). Battles are fully playable from the keyboard (arrows + Enter, `M`, `1`-`9`, `E`). Exploration position resets when you leave or reload; gathering continues as usual.

## Develop
```
npm install
npm run dev      # local dev server
npm test         # vitest
npm run lint     # eslint
npm run build    # production build into dist/
npm run sim      # AI-vs-AI balance probe (SIM_TRIALS, SIM_LEVELS, SIM_FILTER, SIM_FLOORS)
npm run e2e      # Playwright smoke test against the production build (first: npx playwright install chromium)
```

Source layout: `src/` game logic, `src/ui/` view modules (string renderers sharing state via `src/ui/ctx.js`), `data/` JSON content (locations, classes, enemies, quests, events, ...), `test/` vitest suites. Pushes to `main` run tests and deploy to GitHub Pages.

See [PLAN.md](PLAN.md) and [docs/DESIGN.md](docs/DESIGN.md) for the roadmap and design. Art provenance is in [art/LICENSES.md](art/LICENSES.md).

The world overhaul begins with an opt-in **Try scrolling world (experimental)**
button on the World tab. This experimental preview contains connected camp and
Whisperwood areas, newly generated walking/environment art and separately saved
position. It includes persistent tree chopping and herb foraging, a playable
fishing loop, basic camp-object placement, and one wandering forest slime that
starts a tactical battle on contact. Camp is safe. Fleeing returns to the forest
with a short grace period; defeat returns to camp. A defeated slime returns after
ten minutes. A separate selectable real-time combat vertical slice is also
available. Chest storage is experimental; full station production is not yet implemented. The preview
always shows a Knight, not yet the selected party member. Legacy progress continues
normally.
Use WASD/arrows or hold the touch direction buttons; Escape returns to the game.
Select **Axe (1)**, **Sword (2)**, **Forage (3)**, **Rod (4)**, **Build (5)** or **Combat (6)** in the bottom
hotbar. Walk near a tree, the camp practice dummy or a marked herb patch, then
press **Action (E)**.
In Combat mode, press Action to start a Knight/White Healer encounter with a
Slime and Wolf. WASD/arrows move the Knight, Action attacks, `Q` uses Shield
Bash, `X` dodges and `P` toggles tactical pause; touch buttons provide the same
actions. Dodging avoids damage during its recovery. Combat is a bounded vertical
slice; defeat and victory have no legacy inventory or quest rewards yet.
For building, select a tent (5 oak logs), campfire (3 oak logs) or chest (free
for this playtest), face an open
space in camp, and use Action. A green outline marks an available space; red
means it cannot be used. To move a placed object, select Move, face it and use
Action, then walk to and face its new location and use Action again. Dismantle
returns its materials. Existing fixed camp scenery cannot be moved; placed
campfires are decorative for now. Placement, moving and dismantling save
immediately, and the camp supports up to 100 placed objects.
To use a chest, select **Open chest** under Building action, face it and use
Action. Name it and deposit or withdraw stackable backpack items. Moving keeps
its contents; empty it before dismantling. Chest crafting is not yet implemented;
the generated closed-chest artwork awaits user review.
Foraging picks one herb and grants 9 foraging XP at contact; the patch returns after
ten minutes, with its state saved across reloads. Each patch also has a 25% chance
to yield basic bait. Selection and actions never teleport
the Knight. The axe targets nearby oaks/pines; the sword targets the dummy. A
highlight and hint show when a compatible target is in range; out-of-range actions
cause no swing or hit. Actions auto-face the target and stay visible in front of it.
Each successful tree contact collects one log and one woodcutting XP; three hits
deplete a tree, which regrows after ten minutes unless you chop the stump once
more to remove it permanently. Removing the stump gives no additional reward.
Damage, removal and rewards persist across
reloads. Dummy strikes remain feedback-only. Selecting a tool, leaving or losing
focus cancels an unfinished swing. Reduced motion keeps the pose still while
preserving contact. Versioned artwork URLs prevent older offline-cached sprite
sheets from changing walk directions. The user approved the Knight's
four-direction idle loop and textured pond shores in a Dec 17 playtest; camp prop
art still needs approval.
Rewards briefly appear above the character as item and skill-XP gains.
At the pond, select an owned rod and hold Action to cast at full power or release
early for a shorter cast. Basic bait is optional: buy it at a market or find it
while foraging, then enable it before casting. One bait is consumed when the cast
is released, even if the fish escapes. Fish available depend on the pond and your
Fishing level; higher skill, the Ironbark rod and bait improve the odds of rarer
eligible fish.
Without assist, press
Action when a bite appears, then hold to reel and release to ease tension. The
optional Fishing assist (off by default) auto-hooks and keeps tension safe, but you
still need to reel to land a fish. Catches save immediately; an interrupted session
does not award a fish.
Resume development from [docs/HANDOFF.md](docs/HANDOFF.md); new art requirements
are tracked in [art/MANIFEST.md](art/MANIFEST.md).

## License
MIT, see [LICENSE](LICENSE).
