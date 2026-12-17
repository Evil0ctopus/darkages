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
**Walk test**, **Chop test (E)** and **Attack test (F)** move the Knight to safe camp
stations for animation review. Chop uses a practice tree; Attack uses a training
dummy with hit feedback. These are right-facing animation demonstrations, not
resource collection or real battles. Tests can be repeated without consuming items;
leaving or losing focus cancels an unfinished swing. Reduced motion keeps the
character pose still while preserving contact feedback.
Resume development from [docs/HANDOFF.md](docs/HANDOFF.md); new art requirements
are tracked in [art/MANIFEST.md](art/MANIFEST.md).

## License
MIT, see [LICENSE](LICENSE).
