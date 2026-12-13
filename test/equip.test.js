import { describe, it, expect } from "vitest";
import { equip, unequip, setSecondary, gearBonus } from "../src/equip.js";
import { createBattle } from "../src/battle.js";

const base = {
  inventory: { copper_sword: 1, iron_sword: 1, copper_mail: 1 },
  party: [{ id: "knight", xp: 0 }, { id: "archer", xp: 200 }],
};

describe("equipment", () => {
  it("equips, swaps and returns items to inventory", () => {
    let s = equip(base, "knight", "copper_sword");
    expect(s.party[0].equip.weapon).toBe("copper_sword");
    expect(s.inventory.copper_sword).toBe(0);
    s = equip(s, "knight", "iron_sword");
    expect(s.inventory.copper_sword).toBe(1);
    s = unequip(s, "knight", "weapon");
    expect(s.inventory.iron_sword).toBe(1);
    expect(s.party[0].equip.weapon).toBeUndefined();
  });

  it("ignores items you do not own", () => {
    expect(equip(base, "knight", "iron_mail")).toBe(base);
  });

  it("applies gear and secondary skills in battle", () => {
    let s = equip(base, "knight", "copper_sword");
    s = equip(s, "knight", "copper_mail");
    expect(gearBonus(s.party[0])).toEqual({ atk: 3, def: 2, hp: 4 });
    s = setSecondary(s, "knight", "archer");
    const k = createBattle(s.party, "slime_swarm").units.find((u) => u.id === "knight");
    const plain = createBattle(base.party, "slime_swarm").units.find((u) => u.id === "knight");
    expect(k.atk).toBe(plain.atk + 3);
    expect(k.maxHp).toBe(plain.maxHp + 4);
    expect(k.skills.map((x) => x.name)).toContain("Aimed Shot");
  });

  it("requires the donor job to reach level 2", () => {
    const s = { ...base, party: [{ id: "knight", xp: 0 }, { id: "archer", xp: 10 }] };
    expect(setSecondary(s, "knight", "archer")).toBe(s);
    expect(setSecondary(base, "knight", "knight")).toBe(base);
  });
});
