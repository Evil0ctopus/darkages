import { describe, it, expect } from "vitest";
import { equip, unequip, setSecondary, gearBonus, gearEffects, fitsJob } from "../src/equip.js";
import { rollRarity, rollGear, AFFIXES } from "../src/loot.js";
import { sellGear } from "../src/economy.js";
import { createBattle, act, getUnit } from "../src/battle.js";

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
    expect(gearBonus(s.party[0])).toEqual({ atk: 3, def: 2, hp: 4, spd: 0, move: 0 });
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

  it("restricts weapons by job type but lets anyone wear armor and accessories", () => {
    expect(fitsJob("knight", "iron_sword")).toBe(true);
    expect(fitsJob("knight", "ironbark_bow")).toBe(false);
    expect(fitsJob("berserker", "iron_knuckles")).toBe(true);
    expect(fitsJob("sage", "iron_mail")).toBe(true);
    const s = { inventory: { ironbark_bow: 1 }, party: [{ id: "knight", xp: 0 }] };
    expect(equip(s, "knight", "ironbark_bow")).toBe(s);
  });

  it("accessories add speed and movement in battle", () => {
    const s = { inventory: { swift_boots: 1 }, party: [{ id: "knight", xp: 0 }] };
    const worn = equip(s, "knight", "swift_boots");
    const [a] = createBattle(s.party, "slime_swarm").units;
    const [b] = createBattle(worn.party, "slime_swarm").units;
    expect([b.spd - a.spd, b.move - a.move]).toEqual([2, 1]);
  });
});

describe("rolled gear", () => {
  const rngOf = (...v) => { let i = 0; return () => v[i++ % v.length]; };
  const st = { party: [{ id: "knight", xp: 0 }], inventory: {}, gear: [] };

  it("rolls rarity by weight and affixes that fit the slot", () => {
    expect(rollRarity(() => 0)).toBe("common");
    expect(rollRarity(() => 0.99)).toBe("legendary");
    const g = rollGear("iron_mail", "g1", rngOf(0.99, 0.1, 0.5, 0.2, 0.3, 0.4, 0.6));
    expect(g.rarity).toBe("legendary");
    expect(Object.keys(g.affixes)).toHaveLength(3);
    for (const k of Object.keys(g.affixes)) expect(AFFIXES[k].slots).toContain("armor");
  });

  it("adds affixes to gear bonuses and battle effects", () => {
    const inst = { uid: "g1", base: "iron_sword", rarity: "rare", affixes: { atk: 3, crit: 10 } };
    const m = { id: "knight", equip: { weapon: inst } };
    expect(gearBonus(m).atk).toBe(5 + 3);
    expect(gearEffects(m)).toEqual({ crit: 10 });
  });

  it("equips and swaps rolled pieces without losing either", () => {
    const a = { uid: "g1", base: "iron_sword", rarity: "magic", affixes: { atk: 1 } };
    const b = { uid: "g2", base: "iron_sword", rarity: "rare", affixes: { spd: 1 } };
    let s = equip({ ...st, gear: [a, b] }, "knight", "g1");
    expect(s.party[0].equip.weapon).toEqual(a);
    s = equip(s, "knight", "g2");
    expect(s.party[0].equip.weapon).toEqual(b);
    expect(s.gear).toEqual([a]);
    s = unequip(s, "knight", "weapon");
    expect(s.gear).toHaveLength(2);
  });

  it("sells rolled gear for a rarity-scaled price at a market only", () => {
    const g = { uid: "g1", base: "iron_sword", rarity: "rare", affixes: {} };
    const s = { ...st, gear: [g], location: "harbor", gold: 0 };
    expect(sellGear(s, "g1").gold).toBe(100);
    expect(sellGear({ ...s, location: "forest" }, "g1")).toEqual({ ...s, location: "forest" });
  });

  it("applies crit, lifesteal, thorns and venom in battle", () => {
    const knight = { id: "knight", xp: 0, equip: { weapon: { uid: "g1", base: "iron_sword", rarity: "legendary", affixes: { crit: 100, lifesteal: 50, venom: 2 } } } };
    const b = createBattle([knight], "wolf_pack");
    const k = getUnit(b, "p:knight");
    const foe = getUnit(b, "e0");
    Object.assign(k, { x: 3, y: 3, hp: 1 });
    Object.assign(foe, { x: 4, y: 3, hp: 999, maxHp: 999, fx: { thorns: 20 } });
    b.order = ["p:knight", "e0"];
    b.turn = 0;
    const n = act(b, 0, "e0", () => 0);
    const nf = getUnit(n, "e0");
    expect(n.log.at(-1)).toContain("critical");
    expect(nf.statuses.some((x) => x.kind === "poison")).toBe(true);
    expect(getUnit(n, "p:knight").hp).toBeGreaterThan(1);
    expect(n.log.at(-1)).toContain("thorns");
  });
});
