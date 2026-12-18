# Working on Darkages

## Read before changing the game

Current priority: improve the existing playable game. Read
`docs/PLAYABLE-GAME-ROADMAP.md`; the experimental world-overhaul branches are
paused. This priority supersedes their implementation order below.

1. Read `docs/HANDOFF.md` for the latest checkpoint and exact next task.
2. Read the active overhaul sections of `PLAN.md` and `docs/DESIGN.md`.
3. For art, read `art/README.md` and `art/MANIFEST.md`.
4. Read the linked GitHub issue and inspect the relevant code before editing.

The active overhaul plan supersedes the historical idle/tactics roadmap.
Do not treat planned features or generated art as already implemented or approved.

## Implementation and checkpoints

- Work on one bounded milestone task per pull request. Record actual dependencies.
- Keep the existing game playable while building the new world behind an opt-in entry.
- Preserve existing saves, inventories, parties and progression. Persisted schema changes
  need a migration and tests, including reload and export/import round trips.
- Keep simulation and saved data separate from rendering. Use the existing JSON-driven
  content conventions rather than putting gameplay rules in scene code.
- Use the smallest relevant tests during implementation; run `npm test`,
  `npm run lint` and `npm run build` for gameplay checkpoints. Use `npm run e2e`
  for browser-facing changes. Documentation-only checkpoints need no runtime checks.
- Before stopping, update `docs/HANDOFF.md` with completed work, exact next task,
  changed paths, checks actually run, blockers and the branch/PR when known.
- Keep `PLAN.md`, the relevant issue and `art/MANIFEST.md` consistent with actual
  progress. Push completed checkpoints; do not claim unpushed work is recoverable.
- Do not merge or deploy experimental milestones without the user's approval.

## Art

- Generate original art using repository artwork as the style reference. Never use
  ripped, traced or recolored assets from other games.
- Keep versioned raw sources under `art/`; record exact prompts, references, layouts
  and provenance. Produce runtime assets through repeatable scripts under `tools/`.
- Verify frame alignment, foot anchors, transparency, animation loops and collision
  footprints. A standing sprite bobbing is not a completed walk or tool-use cycle.
- Mark assets as generated, integrated, verified and user-approved separately.
