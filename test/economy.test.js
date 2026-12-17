import { describe, it, expect } from "vitest";
import { sell, buy, buyTool, toolMultiplier, isShopHere } from "../src/economy.js";
import { startActivity, progressActivity } from "../src/gather.js";
import { summarizeAway } from "../src/away.js";
import { applyRewards } from "../src/battle.js";
import skills from "../data/skills.json";
import eco from "../data/economy.json";
import recipes from "../data/recipes.json";
import equipment from "../data/equipment.json";

const town = { location: "harbor", travel: null, speed: 1, lastTick: 0, gold: 0, skills: {}, inventory: { oak_log: 10, copper_bar: 2 } };

describe("economy", () => {
  it("sells only at a market and only sellable items", () => {
    const s = sell(town, "oak_log");
    expect(s.gold).toBe(20);
    expect(s.inventory.oak_log).toBe(0);
    expect(sell({ ...town, location: "forest" }, "oak_log")).toEqual({ ...town, location: "forest" });
    expect(sell(town, "mystery")).toBe(town);
    expect(isShopHere({ ...town, travel: {} })).toBe(false);
  });

  it("buying needs gold", () => {
    expect(buy(town, "herb")).toBe(town);
    const s = buy({ ...town, gold: 7 }, "herb");
    expect([s.gold, s.inventory.herb]).toEqual([2, 1]);
  });

  it("sells basic bait through the existing market", () => {
    const purchased = buy({ ...town, gold: 10, inventory: {} }, "basic_bait");
    expect(purchased.inventory.basic_bait).toBe(1);
    expect(purchased.gold).toBe(5);
  });

  it("tools cost gold and materials, and the best one speeds gathering", () => {
    expect(buyTool({ ...town, gold: 10 }, "copper_axe")).toEqual({ ...town, gold: 10 });
    let s = buyTool({ ...town, gold: 40 }, "copper_axe");
    expect(s.gold).toBe(0);
    expect(s.inventory.copper_bar).toBe(0);
    expect(buyTool(s, "copper_axe")).toBe(s);
    expect(toolMultiplier(s, "woodcutting")).toBe(0.8);
    expect(toolMultiplier(s, "mining")).toBe(1);
    s = { ...s, location: "forest", lastTick: 0 };
    s = progressActivity(startActivity(s, "chop_oak"), 8000 * 0.8);
    expect(s.inventory.oak_log).toBe(11);
  });

  it("rare drops roll once per completed cycle", () => {
    const base = { skills: {}, inventory: {} };
    const s = progressActivity(startActivity(base, "mine_iron"), 0, skills.activities, () => 0); // no cycles: no roll
    expect(s.inventory.raw_gem).toBeUndefined();
    const lvl = { skills: { mining: 450 }, inventory: {} };
    const hit = progressActivity(startActivity(lvl, "mine_iron"), 16000 * 3, skills.activities, () => 0);
    expect(hit.inventory.raw_gem).toBe(3);
    const miss = progressActivity(startActivity(lvl, "mine_iron"), 16000 * 3, skills.activities, () => 0.99);
    expect(miss.inventory.raw_gem).toBeUndefined();
  });

  it("battle victories pay gold", () => {
    const out = applyRewards({ party: [], inventory: {}, gold: 5 }, { result: "win", encounterId: "slime_swarm", units: [] });
    expect(out.gold).toBe(25);
  });

  it("summarizes offline gains", () => {
    const before = { inventory: { oak_log: 1 }, skills: { woodcutting: 10 }, travel: null };
    const after = { inventory: { oak_log: 6 }, skills: { woodcutting: 60 }, travel: null, location: "forest" };
    expect(summarizeAway(before, after, 1000)).toBeNull();
    expect(summarizeAway(before, after, 120000)).toMatchObject({ items: { oak_log: 5 }, xp: { woodcutting: 50 }, arrived: null });
    expect(summarizeAway(before, before, 120000)).toBeNull();
  });

  it("everything gatherable, craftable or tool-related is priced or obtainable", () => {
    for (const a of Object.values(skills.activities)) {
      for (const k of Object.keys(a.yields)) expect(eco.sell[k], k).toBeGreaterThan(0);
      if (a.rare) expect(eco.sell[a.rare.item], a.rare.item).toBeGreaterThan(0);
    }
    for (const r of Object.values(recipes.recipes)) for (const k of Object.keys(r.outputs)) expect(eco.sell[k], k).toBeGreaterThan(0);
    for (const k of Object.keys(equipment)) expect(eco.sell[k], k).toBeGreaterThan(0);
    for (const t of Object.values(eco.tools)) expect(skills.skills[t.skill], t.name).toBeDefined();
  });
});
