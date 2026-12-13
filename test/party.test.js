import { describe, it, expect } from "vitest";
import { canRecruit, recruit, isUnlocked } from "../src/party.js";
import classes from "../data/classes.json";

const base = { travel: null, inventory: { herb: 5 }, party: [] };

describe("party", () => {
  it("recruits a class and pays its cost", () => {
    const s = recruit(base, "thief");
    expect(s.party).toEqual([{ id: "thief", xp: 0 }]);
    expect(s.inventory.herb).toBe(0);
  });

  it("rejects duplicates, missing materials and locked classes", () => {
    expect(canRecruit(recruit(base, "thief"), "thief")).toBe(false);
    expect(canRecruit({ ...base, inventory: {} }, "thief")).toBe(false);
    const rich = { ...base, inventory: { iron_bar: 2, oak_log: 5 } };
    expect(canRecruit(rich, "lancer")).toBe(false);
    const withKnight = { ...rich, party: [{ id: "knight", xp: 200 }] };
    expect(isUnlocked(withKnight, classes.find((c) => c.id === "lancer"))).toBe(true);
    expect(canRecruit(withKnight, "lancer")).toBe(true);
  });
});
