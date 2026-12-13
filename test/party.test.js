import { describe, it, expect } from "vitest";
import { canRecruit, recruit, isUnlocked, learnSkill, canLearn, knownSkills } from "../src/party.js";
import { createBattle } from "../src/battle.js";
import { setSecondary } from "../src/equip.js";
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

  it("learning spends JP once and rejects innate or unaffordable skills", () => {
    const s = { party: [{ id: "knight", xp: 0, jp: 70 }] };
    expect(canLearn(s, "knight", "Shield Bash")).toBe(false); // costs 100
    expect(canLearn(s, "knight", "Slash")).toBe(false); // innate
    const l = learnSkill(s, "knight", "Guard Up");
    expect(l.party[0]).toMatchObject({ jp: 10, learned: ["Guard Up"] });
    expect(learnSkill(l, "knight", "Guard Up")).toBe(l);
    expect(knownSkills(l.party[0]).map((k) => k.name)).toEqual(["Slash", "Guard Up"]);
  });

  it("a secondary job lends only what the donor has learned", () => {
    const s = { party: [{ id: "knight", xp: 0 }, { id: "archer", xp: 0, learned: ["Poison Arrow"] }] };
    const k = createBattle(setSecondary({ ...s, party: [{ ...s.party[0] }, { ...s.party[1], xp: 200 }] }, "knight", "archer").party, "slime_swarm").units[0];
    expect(k.skills.map((x) => x.name)).toEqual(["Slash", "Aimed Shot", "Poison Arrow"]);
  });
});
