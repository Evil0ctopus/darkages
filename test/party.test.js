import { describe, it, expect } from "vitest";
import { chooseHero, squadOf, toggleSquad, battleParty, renameMember, canRecruit, recruit, isUnlocked, learnSkill, canLearnPassive, learnPassive, passiveTotals, canLearn, knownSkills } from "../src/party.js";
import { createBattle } from "../src/battle.js";
import { setSecondary } from "../src/equip.js";
import classes from "../data/classes.json";

const base = { travel: null, inventory: { herb: 5 }, party: [] };

describe("party", () => {
  it("lets a new game pick a free named starter, but only once and only starters", () => {
    const s = chooseHero({ ...base, inventory: {} }, "archer", "Robin");
    expect(s.party).toEqual([{ id: "archer", xp: 0, name: "Robin" }]);
    expect(chooseHero(s, "knight").party).toHaveLength(1);
    expect(chooseHero(base, "lancer").party).toEqual([]);
  });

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

  describe("roster", () => {
    const six = { party: ["knight", "archer", "monk", "thief", "lancer", "alchemist"].map((id) => ({ id, xp: 0 })) };

    it("fights with the first four recruits until a squad is chosen, and keeps at least one", () => {
      expect(squadOf(six)).toEqual(["knight", "archer", "monk", "thief"]);
      expect(toggleSquad(six, "lancer")).toBe(six); // full
      let s = toggleSquad(six, "thief");
      s = toggleSquad(s, "lancer");
      expect(squadOf(s)).toEqual(["knight", "archer", "monk", "lancer"]);
      const solo = { party: [{ id: "knight", xp: 0 }], squad: ["knight"] };
      expect(toggleSquad(solo, "knight")).toBe(solo);
    });

    it("puts the squad first in battle and lets benched members still lend skills", () => {
      const s = toggleSquad(toggleSquad(six, "thief"), "lancer");
      const party = battleParty(s);
      expect(party.map((m) => m.id).slice(0, 4)).toEqual(["knight", "archer", "monk", "lancer"]);
      expect(party).toHaveLength(6);
      const b = createBattle(party, "slime_swarm");
      expect(b.units.filter((u) => u.side === "party").map((u) => u.id)).toEqual(["knight", "archer", "monk", "lancer"]);
    });

    it("recruits into a free squad slot and renames safely", () => {
      const s = recruit({ ...base, squad: ["knight"], party: [{ id: "knight", xp: 0 }] }, "thief");
      expect(s.squad).toEqual(["knight", "thief"]);
      const named = renameMember(s, "thief", '  <b>"Sly" Fox the Great Indeed ');
      expect(named.party[1].name).toBe("bSly Fox the Gre");
      expect(createBattle(battleParty(named), "slime_swarm").units.find((u) => u.id === "thief").name).toBe("bSly Fox the Gre");
      expect(renameMember(named, "thief", "  ").party[1].name).toBeUndefined();
    });
  });

  it("extra skills and passives respect level, prerequisites and JP", () => {
    let s = { party: [{ id: "knight", xp: 0, jp: 1000 }] };
    expect(canLearn(s, "knight", "Fortify")).toBe(false); // needs Guard Up
    expect(canLearn(s, "knight", "Rending Blow")).toBe(true);
    expect(canLearn(s, "knight", "Vengeful Strike")).toBe(false);
    expect(canLearnPassive(s, "knight", "brawn_2")).toBe(false);
    s = learnPassive(learnPassive(s, "knight", "brawn_1"), "knight", "brawn_2");
    expect(s.party[0]).toMatchObject({ jp: 760, passives: ["brawn_1", "brawn_2"] });
    expect(passiveTotals(s.party[0]).bonus.atk).toBe(3);
    expect(learnPassive(s, "knight", "archer_sig")).toBe(s);
  });
});
