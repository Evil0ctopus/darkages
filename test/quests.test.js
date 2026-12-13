import { describe, it, expect } from "vitest";
import { availableQuests, canClaim, claim, questProgress, routeOpen, recordWin } from "../src/quests.js";
import { applyRewards } from "../src/battle.js";
import { isUnlocked } from "../src/party.js";
import quests from "../data/quests.json";
import world from "../data/locations.json";
import encounters from "../data/encounters.json";
import classes from "../data/classes.json";
import equipment from "../data/equipment.json";
import eco from "../data/economy.json";

const defs = quests.quests;
const base = { location: "harbor", travel: null, gold: 0, inventory: {}, skills: {}, party: [] };

describe("quests", () => {
  it("only offers quests whose prerequisites are done", () => {
    expect(availableQuests(base)).toEqual(["first_catch"]);
    const s = { ...base, quests: { done: ["first_catch"] } };
    expect(availableQuests(s)).toEqual(["muster"]);
  });

  it("claiming needs the objective, the right town, and pays out once", () => {
    const poor = { ...base, inventory: { minnow: 4 } };
    expect(canClaim(poor, "first_catch")).toBe(false);
    const s = { ...base, inventory: { minnow: 6 } };
    expect(canClaim({ ...s, location: "forest" }, "first_catch")).toBe(false);
    const done = claim(s, "first_catch");
    expect(done).toMatchObject({ gold: 30, inventory: { minnow: 1, healing_potion: 1 }, quests: { done: ["first_catch"] } });
    expect(claim(done, "first_catch")).toBe(done);
  });

  it("battle wins count toward defeat objectives and wins are recorded", () => {
    const s = applyRewards({ ...base, quests: { done: ["first_catch", "muster"] } }, { result: "win", encounterId: "wolf_pack", units: [] });
    expect(s.stats.wins.wolf_pack).toBe(1);
    expect(questProgress(s, "wolves")[0]).toMatchObject({ have: 1, need: 1 });
    expect(recordWin(s, "wolf_pack").stats.wins.wolf_pack).toBe(2);
  });

  it("quests gate routes and jobs", () => {
    expect(routeOpen(base, "keep")).toBe(false);
    expect(routeOpen({ ...base, quests: { done: ["road_to_keep"] } }, "keep")).toBe(true);
    expect(routeOpen(base, "forest")).toBe(true);
    const knight = { quests: { done: [] }, party: [{ id: "knight", xp: 800 }] };
    const paladin = classes.find((c) => c.id === "paladin");
    expect(isUnlocked(knight, paladin)).toBe(false);
    expect(isUnlocked({ ...knight, quests: { done: ["keep_siege"] } }, paladin)).toBe(true);
  });
});

describe("quest data", () => {
  it("references real things and the story can always be finished", () => {
    const items = new Set([...Object.keys(eco.sell), ...Object.keys(equipment)]);
    for (const [id, q] of Object.entries(defs)) {
      expect(world.locations[q.at], id).toBeDefined();
      for (const r of q.requires ?? []) expect(defs[r], `${id} requires ${r}`).toBeDefined();
      for (const k of Object.keys(q.rewards?.items ?? {})) expect(items.has(k), `${id} reward ${k}`).toBe(true);
      for (const o of q.objectives) {
        if (o.type === "defeat") expect(encounters[o.encounter], id).toBeDefined();
        if (o.type === "deliver") expect(items.has(o.item), `${id} ${o.item}`).toBe(true);
      }
    }
    for (const loc of Object.values(world.locations)) if (loc.requires) expect(defs[loc.requires]).toBeDefined();
    for (const c of classes) if (c.quest) expect(defs[c.quest], c.id).toBeDefined();

    // Fixpoint: a quest is doable when its town and the towns of its fights are reachable with earlier quests done.
    const done = new Set();
    const open = (loc) => !world.locations[loc].requires || done.has(world.locations[loc].requires);
    const fightTown = (enc) => Object.entries(world.locations).find(([, l]) => (l.encounters ?? []).includes(enc))?.[0];
    let progressed = true;
    while (progressed) {
      progressed = false;
      for (const [id, q] of Object.entries(defs)) {
        const towns = [q.at, ...q.objectives.filter((o) => o.type === "defeat").map((o) => fightTown(o.encounter))];
        if (!done.has(id) && (q.requires ?? []).every((r) => done.has(r)) && towns.every((t) => t && open(t))) {
          done.add(id);
          progressed = true;
        }
      }
    }
    expect([...done].sort()).toEqual(Object.keys(defs).sort());
  });
});
