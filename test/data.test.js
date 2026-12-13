import { describe, it, expect } from "vitest";
import world from "../data/locations.json";
import skills from "../data/skills.json";
import recipes from "../data/recipes.json";
import enemies from "../data/enemies.json";
import encounters from "../data/encounters.json";
import equipment from "../data/equipment.json";

const locs = Object.entries(world.locations);

describe("game data integrity", () => {
  it("routes point at real locations and are two-way", () => {
    for (const [id, loc] of locs) {
      for (const [to, ms] of Object.entries(loc.routes)) {
        expect(world.locations[to], `${id}->${to}`).toBeDefined();
        expect(world.locations[to].routes[id], `${to}->${id}`).toBe(ms);
      }
    }
  });

  it("every location only references defined activities, recipes and encounters", () => {
    for (const [id, loc] of locs) {
      for (const a of loc.activities ?? []) expect(skills.activities[a], `${id}:${a}`).toBeDefined();
      for (const r of loc.crafting ?? []) expect(recipes.recipes[r], `${id}:${r}`).toBeDefined();
      for (const e of loc.encounters ?? []) expect(encounters[e], `${id}:${e}`).toBeDefined();
    }
  });

  it("every encounter, activity and recipe is reachable somewhere", () => {
    const used = (key) => new Set(locs.flatMap(([, l]) => l[key] ?? []));
    for (const id of Object.keys(encounters)) expect(used("encounters").has(id), id).toBe(true);
    for (const id of Object.keys(skills.activities)) expect(used("activities").has(id), id).toBe(true);
    for (const id of Object.keys(recipes.recipes)) expect(used("crafting").has(id), id).toBe(true);
  });

  it("encounters use real enemies, fit the spawn slots and every ingredient or gear piece is obtainable", () => {
    for (const [id, enc] of Object.entries(encounters)) {
      expect(enc.enemies.length, id).toBeLessThanOrEqual(6);
      for (const e of enc.enemies) expect(enemies[e], `${id}:${e}`).toBeDefined();
    }
    const produced = new Set([
      ...Object.values(skills.activities).flatMap((a) => Object.keys(a.yields)),
      ...Object.values(recipes.recipes).flatMap((r) => Object.keys(r.outputs)),
      ...Object.values(encounters).flatMap((e) => Object.keys(e.drops ?? {})),
    ]);
    for (const [id, r] of Object.entries(recipes.recipes))
      for (const k of Object.keys(r.inputs)) expect(produced.has(k), `${id} needs ${k}`).toBe(true);
    for (const item of Object.keys(equipment)) expect(produced.has(item), item).toBe(true);
  });
});
