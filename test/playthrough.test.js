import { describe, it, expect } from "vitest";
import world from "../data/locations.json";
import encounters from "../data/encounters.json";
import classes from "../data/classes.json";
import { questDefs } from "../src/quests.js";
import { FOREST_SLIME } from "../src/worldEncounter.js";

// Plays the critical path abstractly: travel wherever roads are open, complete every quest whose giver is reachable.
function simulate() {
  const done = new Set();
  const seen = new Set([world.start]);
  for (let changed = true; changed;) {
    changed = false;
    for (const id of [...seen]) {
      for (const to of Object.keys(world.locations[id].routes)) {
        const need = world.locations[to].requires;
        if (!seen.has(to) && (!need || done.has(need))) { seen.add(to); changed = true; }
      }
    }
    for (const [id, q] of Object.entries(questDefs)) {
      const fights = q.objectives.filter((o) => o.type === "defeat").every((o) => [...seen].some((l) => world.locations[l].encounters?.includes(o.encounter)));
      if (!done.has(id) && seen.has(q.at) && (q.requires ?? []).every((r) => done.has(r)) && fights) { done.add(id); changed = true; }
    }
  }
  return { done, seen };
}

describe("playthrough", () => {
  const { done, seen } = simulate();

  it("every location can be reached", () => {
    expect([...Object.keys(world.locations)].filter((l) => !seen.has(l))).toEqual([]);
  });

  it("every quest can be completed, including the final boss quest", () => {
    expect(Object.keys(questDefs).filter((q) => !done.has(q))).toEqual([]);
    expect(done.has("ember_drake")).toBe(true);
  });

  it("every job is unlockable through quests or base-job levels", () => {
    const stuck = classes.filter((c) => (c.quest && !done.has(c.quest)) || (c.unlock && !classes.some((b) => b.id === c.unlock.class)));
    expect(stuck.map((c) => c.id)).toEqual([]);
  });

  it("every encounter can be fought from some reachable location", () => {
    for (const id of Object.keys(encounters)) {
      expect([...seen].some((l) => world.locations[l].encounters?.includes(id)) ||
        (id === FOREST_SLIME.id && seen.has(FOREST_SLIME.map)), id).toBe(true);
    }
  });
});
