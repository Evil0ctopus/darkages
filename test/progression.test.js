import { describe, it, expect } from "vitest";
import { migrate, exportSave, importSave, SAVE_VERSION } from "../src/save.js";
import { offlineWindow, summarizeAway, OFFLINE_CAP_MS } from "../src/away.js";
import { checkAchievements } from "../src/achievements.js";
import { canAscend, ascend, ascensionBonus } from "../src/prestige.js";
import { applyRewards } from "../src/battle.js";
import world from "../data/locations.json";
import encounters from "../data/encounters.json";
import quests from "../data/quests.json";

const base = { location: "harbor", travel: null, gold: 0, inventory: {}, skills: {}, party: [], lastTick: 1000, speed: 2 };

describe("save", () => {
  it("migrates v1 saves and round-trips exports", () => {
    const old = { location: "forest", lastTick: 5, gold: 7 };
    expect(migrate(old)).toMatchObject({ version: SAVE_VERSION, achievements: [], ascensions: 0, gold: 7 });
    expect(importSave(exportSave(old))).toEqual(migrate(old));
  });

  it("rejects garbage and invalid saves", () => {
    expect(importSave("not base64!!")).toBeNull();
    expect(importSave(exportSave({ hello: 1 }))).toBeNull();
    expect(importSave(exportSave({ location: "nowhere", lastTick: 1 }), (s) => !!world.locations[s.location])).toBeNull();
  });
});

describe("offline cap", () => {
  it("credits at most the cap and flags it", () => {
    expect(offlineWindow(0, 1000)).toEqual({ credited: 1000, capped: false });
    expect(offlineWindow(0, OFFLINE_CAP_MS + 5)).toEqual({ credited: OFFLINE_CAP_MS, capped: true });
  });

  it("reports gold gained while away", () => {
    const s = summarizeAway({ ...base }, { ...base, gold: 40 }, 120000, true);
    expect(s).toMatchObject({ gold: 40, capped: true });
  });
});

describe("achievements", () => {
  it("unlocks once and pays gold", () => {
    const won = { ...base, stats: { wins: { slime_swarm: 1 } } };
    const r = checkAchievements(won);
    expect(r.unlocked).toContain("first_blood");
    expect(r.state.gold).toBeGreaterThan(0);
    const again = checkAchievements(r.state);
    expect(again.unlocked).not.toContain("first_blood");
    expect(again.state).toBe(r.state);
  });
});

describe("ascension", () => {
  const cleared = { ...base, quests: { done: ["ember_drake"] }, ascensions: 1, achievements: ["a"], party: [{ id: "knight" }], gold: 99 };

  it("needs the final quest and keeps only permanent progress", () => {
    expect(canAscend(base)).toBe(false);
    expect(ascend(base, "harbor")).toBe(base);
    const next = ascend(cleared, "harbor", 5);
    expect(next).toMatchObject({ ascensions: 2, achievements: ["a"], location: "harbor", speed: 2, lastTick: 5 });
    expect(next.party).toBeUndefined();
    expect(next.gold).toBeUndefined();
  });

  it("boosts battle gold and xp", () => {
    const s = { ...base, ascensions: 5, party: [{ id: "knight", xp: 0 }] };
    const b = { result: "win", encounterId: "slime_swarm", units: [{ side: "party", id: "knight" }] };
    expect(ascensionBonus(s)).toBeCloseTo(1.5);
    expect(applyRewards(s, b).party[0].xp).toBe(Math.round(encounters.slime_swarm.xp * 1.5));
  });
});

describe("world map", () => {
  it("every location can be reached by completing quests in order", () => {
    const done = [];
    const reached = new Set([world.start]);
    for (let changed = true; changed;) {
      changed = false;
      for (const [id, loc] of Object.entries(world.locations)) {
        if (!reached.has(id) && (!loc.requires || done.includes(loc.requires)) && Object.keys(loc.routes).some((r) => reached.has(r))) { reached.add(id); changed = true; }
      }
      for (const [id, q] of Object.entries(quests.quests)) {
        if (!done.includes(id) && reached.has(q.at) && (q.requires ?? []).every((r) => done.includes(r))) { done.push(id); changed = true; }
      }
    }
    expect([...reached].sort()).toEqual(Object.keys(world.locations).sort());
    expect(done.sort()).toEqual(Object.keys(quests.quests).sort());
  });
});

describe("boss first clear", () => {
  it("pays the bonus only on the first win", () => {
    const b = { result: "win", encounterId: "drake_roost", units: [] };
    const first = applyRewards(base, b);
    const second = applyRewards(first, b);
    expect(first.gold).toBeGreaterThanOrEqual(encounters.drake_roost.firstClearGold);
    expect(second.gold - first.gold).toBeLessThan(encounters.drake_roost.firstClearGold);
  });
});
