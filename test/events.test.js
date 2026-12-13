import { describe, it, expect } from "vitest";
import eventData from "../data/events.json";
import world from "../data/locations.json";
import eco from "../data/economy.json";
import equipment from "../data/equipment.json";
import skills from "../data/skills.json";
import recipes from "../data/recipes.json";
import encounters from "../data/encounters.json";
import { maybeTrigger, chooseEvent, canChoose, dismissEvent } from "../src/events.js";

const base = { location: "harbor", travel: null, gold: 50, inventory: {}, party: [{ id: "knight", xp: 0 }] };
const defs = eventData;

describe("events data", () => {
  it("only reference real locations and obtainable items", () => {
    const known = new Set([
      ...Object.keys(eco.sell),
      ...Object.keys(equipment),
      ...Object.values(skills.activities).flatMap((a) => [...Object.keys(a.yields), a.rare?.item].filter(Boolean)),
      ...Object.values(recipes.recipes).flatMap((r) => Object.keys(r.outputs)),
      ...Object.values(encounters).flatMap((e) => Object.keys(e.drops ?? {})),
    ]);
    for (const [id, e] of Object.entries(defs.events)) {
      for (const l of e.at ?? []) expect(world.locations[l], `${id}:${l}`).toBeDefined();
      expect(e.choices.length, id).toBeGreaterThan(0);
      for (const c of e.choices) for (const k of Object.keys(c.items ?? {})) expect(known.has(k), `${id}:${k}`).toBe(true);
    }
  });
  it("every location can roll at least one event", () => {
    for (const id of Object.keys(world.locations))
      expect(Object.values(defs.events).some((e) => !e.at || e.at.includes(id)), id).toBe(true);
  });
});

describe("event flow", () => {
  it("schedules first, then fires once the delay passes", () => {
    const s1 = maybeTrigger(base, 1000, () => 0, defs);
    expect(s1.event).toBeUndefined();
    expect(s1.nextEventAt).toBe(1000 + defs.minDelayMs);
    expect(maybeTrigger(s1, 2000, () => 0, defs).event).toBeUndefined();
    const s2 = maybeTrigger(s1, s1.nextEventAt, () => 0, defs);
    expect(s2.event.id).toBeTruthy();
    expect(maybeTrigger(s2, s2.nextEventAt + 1, () => 0, defs).event).toBe(s2.event);
  });
  it("does not fire while travelling or in battle", () => {
    const s = { ...base, nextEventAt: 0 };
    expect(maybeTrigger({ ...s, travel: { to: "forest" } }, 10, () => 0, defs).event).toBeUndefined();
    expect(maybeTrigger({ ...s, battle: {} }, 10, () => 0, defs).event).toBeUndefined();
  });
  it("applies costs and rewards, and handles failed gambles", () => {
    const merchant = { ...base, event: { id: "wandering_merchant" } };
    const bought = chooseEvent(merchant, 0, () => 0, defs);
    expect(bought.gold).toBe(35);
    expect(bought.inventory.healing_potion).toBe(1);
    expect(chooseEvent(bought, 1, () => 0, defs)).toBe(bought);
    expect(dismissEvent(bought).event).toBeNull();
    const wisp = { ...base, location: "marsh", event: { id: "will_o_wisp" } };
    expect(chooseEvent(wisp, 0, () => 0.1, defs).inventory.glowcap).toBe(1);
    const lost = chooseEvent(wisp, 0, () => 0.9, defs);
    expect(lost.gold).toBe(35);
    expect(lost.inventory.glowcap).toBeUndefined();
  });
  it("blocks choices the player cannot afford", () => {
    expect(canChoose({ ...base, gold: 5, event: { id: "wandering_merchant" } }, 0, defs)).toBe(false);
  });
});
