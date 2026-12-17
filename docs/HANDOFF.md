# World overhaul handoff

## Latest checkpoint

- Date: 2026-12-17.
- Milestone: M0, durable planning checkpoint.
- Branch: `copilot/world-overhaul-plan`.
- Publication: planning PR on the branch above. Resolve its current state with
  `gh pr view copilot/world-overhaul-plan --repo Evil0ctopus/darkages`.
  Nothing from this overhaul has been deployed.
- Live baseline: the original idle/tactical game plus the merged small Whisperwood
  prototype. The user rejected that prototype as too small; do not expand it into
  another fixed-screen board.

## Read to resume

Read `AGENTS.md`, the active sections of `PLAN.md` and `docs/DESIGN.md`,
then `art/MANIFEST.md`. Read [foundation issue #57](https://github.com/Evil0ctopus/darkages/issues/57)
before implementing M1; all six milestone issues are linked in `PLAN.md`.
The conversation is not required to recover the agreed direction.

## Completed in this checkpoint

- Recorded the approved scrolling-world, active fishing/gathering, placeable camp,
  station production and animated real-time party combat direction.
- Defined milestone dependencies and measurable completion gates.
- Specified how to preserve the legacy game/saves while introducing an opt-in mode.
- Added art requirements and a prompt/provenance/approval record template.
- Added repository instructions requiring progress and handoff updates.
- Created six milestone issues with acceptance criteria and explicit prerequisites.
- Addressed PR #63 review feedback on milestone gates and art scope in
  `PLAN.md`, `docs/DESIGN.md`, `art/MANIFEST.md` and this handoff.

No Phaser dependency, runtime implementation, generated artwork, save migration or
gameplay change is included in M0. Do not report those planned features as built.

## Exact next task

After M0 planning approval, M1: inspect the current application/render loop,
save migration, input and offline-progress paths. Define the scene/simulation/save
boundary in its issue, choose and check a compatible Phaser version, then implement
an opt-in scrolling world entry without changing live travel, rewards or tactical combat.

Prove camera following, collision and keyboard/touch movement with temporary
existing assets. Measure readable character/tile scale before fixing art dimensions
and generating A1/A2. Record the chosen dimensions and animation/event metadata
contract in `art/MANIFEST.md` before production generation.

## Decisions not yet finalized

- Exact tile/frame sizes, zoom, map layouts and animation frame counts: M1/M2.
- Camp naming, resource regeneration times, construction costs and station unlocks:
  tune within the documented progression, do not invent broad systems in M1.
- Combat encounter boundaries, defeat penalties and in-fight persistence: M5.
- Long-term retirement or retention of legacy idle gathering: decide before removing
  old UI; the new offline focus is camp production.
- Controller support and optional crafting minigames are not first-slice promises.

## Checks and blockers

- This checkpoint changes documentation only; no runtime validation required.
- `git diff --check` and relative Markdown link checks passed for the planning
  documents. Gameplay tests were not run for this documentation-only checkpoint.
- PR #63 review corrections: `git diff --check` passed and secret scanning found
  no secrets. Runtime tests were not run for these documentation-only changes.
- Automated secret scanning, coordinated review and CodeQL tools were not available
  when the planning checkpoint began. Do not describe unavailable checks as passed.
- M0 approval is required before starting M1. Experimental M1 PR #64 and M2
  PR #66 have already been started on stacked branches; they do not establish
  M0 approval or change this prerequisite. Consult their handoffs for their status.
- If generation tools or required permissions are unavailable, record that
  explicitly rather than substituting emoji or labeling placeholder art as finished.

## Checkpoint discipline

At each completed task, replace the current-status/next-task entries with reality,
link its issue/PR, record checks actually run and push the checkpoint. Do not store
tokens, credentials, personal save data or machine-specific paths here.
User approval is required before merging/deploying experimental milestones.
