# Darkages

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
- **Economy and crafting:** gathering skills, tool upgrades, forged gear, shops, rare drops.
- **Whisperwood exploration:** move your lead character around a small clearing, gather beside trees and herbs, or fish at the pond. Existing idle gathering and world-map travel still work.
- **Quests, events, achievements and ascension** for long-term goals.
- **Rift:** endless floors with rotating bosses; cook and brew supplies (feast, wards, draught) to prepare. Beyond the Caldera lies **Frostveil Reach** and the Glacial Wyrm.
- **Animated battles:** idle, attack and hit frames for every unit (`tools/make_frames.py`).
- **Alerts:** local arrival notifications, plus optional closed-tab push alerts through a small Cloudflare Worker, see [worker/README.md](worker/README.md).
- **Installable (PWA)** and playable offline after the first load. Saves live in `localStorage`; use Export / Import to back them up.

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
position; it does not yet include active gathering, fishing, building or combat.
The preview always shows a Knight, not yet the selected party member. Legacy
progress continues normally and the preview grants no rewards.
Use WASD/arrows or hold the touch direction buttons; Escape returns to the game.
Select **Axe (1)** or **Sword (2)** in the bottom hotbar, walk near a tree or the
camp practice dummy, then press **Action (E)**. Selection and actions never teleport
the Knight. The axe targets nearby oaks/pines; the sword targets the dummy. A
highlight and hint show when a compatible target is in range; out-of-range actions
cause no swing or hit. Actions auto-face the target and stay visible in front of it.
These are feedback-only demonstrations, not resource collection or real battles.
Selecting a tool, leaving or losing focus cancels an unfinished swing. Reduced
motion keeps the pose still while preserving contact feedback. Versioned artwork
URLs prevent older offline-cached sprite sheets from changing walk directions.
The Knight now has a four-direction idle loop; ponds have textured shores and
collision that follows their visible banks. These additions need playtest review.
Resume development from [docs/HANDOFF.md](docs/HANDOFF.md); new art requirements
are tracked in [art/MANIFEST.md](art/MANIFEST.md).

## License
MIT, see [LICENSE](LICENSE).
