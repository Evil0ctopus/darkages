import { describe, it, expect } from "vitest";
import enemies from "../data/enemies.json";
import { riftEncounter, createRiftBattle, enterRift, canEnterRift, afterRiftBattle, leaveRift, floorScale, isBossFloor, modifierOf, weekSeed, useSupply, canUseSupply, MODIFIERS, RIFT_KEY } from "../src/rift.js";
import { applyRewards, endTurn, MAX_ROUNDS, getUnit } from "../src/battle.js";
import { checkAchievements } from "../src/achievements.js";
import { migrate } from "../src/save.js";
import eco from "../data/economy.json";

const base = { location: "keep", party: [{ id: "knight", xp: 0 }], inventory: { [RIFT_KEY]: 1 } };

describe("rifts", () => {
  it("scales foes by 1.15 per floor and only uses real enemies", () => {
    for (let f = 1; f <= 40; f++) {
      const enc = riftEncounter(f);
      expect(enc.enemies.length).toBeLessThanOrEqual(6);
      for (const id of enc.enemies) expect(enemies[id], `${f}:${id}`).toBeDefined();
      for (const k of Object.keys(enc.drops)) expect(eco.sell[k] ?? k === RIFT_KEY, k).toBeTruthy();
    }
    const b = createRiftBattle(base.party, 4);
    const slimeHp = enemies[b.units.find((u) => u.side === "enemy").id].hp;
    expect(b.units.find((u) => u.side === "enemy").maxHp).toBe(Math.round(slimeHp * floorScale(4)));
    expect(isBossFloor(5)).toBe(true);
    expect(riftEncounter(5).enemies[0]).toBe("drake");
  });

  it("scales boss-floor enemy HP, ATK and DEF separately", () => {
    for (const floor of [5, 10, 15, 20]) {
      const b = createRiftBattle(base.party, floor);
      const scale = 1.15 ** (floor * 0.6);
      const defScale = 1.15 ** (floor * 0.1);
      for (const foe of b.units.filter((u) => u.side === "enemy")) {
        const stats = enemies[foe.id];
        expect(foe.maxHp).toBe(Math.round(stats.hp * scale * 0.25));
        expect(foe.hp).toBe(foe.maxHp);
        expect(foe.atk).toBe(Math.round(stats.atk * scale));
        expect(foe.def).toBe(Math.round(stats.def * defScale));
      }
    }
  });

  it("floors past 2 rotate modifiers, bosses rotate and modifiers change the battle", () => {
    expect(modifierOf(2)).toBeNull();
    expect(modifierOf(5)).toBeNull();
    const seen = new Set(Array.from({ length: 40 }, (_, i) => modifierOf(i + 1)?.id).filter(Boolean));
    expect(seen.size).toBe(MODIFIERS.length);
    expect([5, 10, 15, 20].map((f) => riftEncounter(f).enemies[0])).toEqual(["drake", "void_seraph", "caldera_tyrant", "drake"]);
    const armored = Array.from({ length: 40 }, (_, i) => i + 1).find((f) => modifierOf(f)?.id === "armored");
    const b = createRiftBattle(base.party, armored);
    const foe = b.units.find((u) => u.side === "enemy");
    expect(foe.def).toBe(Math.round(enemies[foe.id].def * floorScale(armored) * 1.3));
    const inferno = Array.from({ length: 40 }, (_, i) => i + 1).find((f) => modifierOf(f)?.id === "inferno");
    expect(createRiftBattle(base.party, inferno).zones.length).toBeGreaterThan(0);
    for (let f = 1; f <= 40; f++) expect(riftEncounter(f).enemies.length).toBeLessThanOrEqual(6);
  });

  it("the weekly seed reshuffles modifiers and sticks to the run; new modifiers scale foes", () => {
    const week = 1_700_000_000_000;
    expect(weekSeed(week)).toBe(weekSeed(week + 86400000 * 3));
    expect(weekSeed(week + 86400000 * 7)).toBe(weekSeed(week) + 1);
    const differs = Array.from({ length: 12 }, (_, i) => i + 3).filter((f) => modifierOf(f, 0)?.id !== modifierOf(f, 1)?.id);
    expect(differs.length).toBeGreaterThan(5);
    const run = enterRift(base, 7);
    expect(afterRiftBattle(run, { rift: 1, result: "win" }).rift).toEqual({ floor: 2, seed: 7 });
    const frenzied = Array.from({ length: 40 }, (_, i) => i + 1).find((f) => modifierOf(f)?.id === "frenzied");
    const foe = createRiftBattle(base.party, frenzied).units.find((u) => u.side === "enemy");
    expect(foe.atk).toBe(Math.round(enemies[foe.id].atk * floorScale(frenzied) * 1.3));
    const brittle = Array.from({ length: 40 }, (_, i) => i + 1).find((f) => modifierOf(f)?.id === "brittle");
    const weak = createRiftBattle(base.party, brittle).units.find((u) => u.side === "enemy");
    expect(weak.maxHp).toBe(Math.round(enemies[weak.id].hp * floorScale(brittle) * 0.7));
  });

  it("costs a key to enter and ends on defeat", () => {
    expect(canEnterRift({ ...base, inventory: {} })).toBe(false);
    const s = enterRift(base);
    expect(s.rift).toEqual({ floor: 1, seed: weekSeed() });
    expect(s.inventory[RIFT_KEY]).toBe(0);
    expect(enterRift(s)).toBe(s);
    expect(afterRiftBattle(s, { rift: 1, result: "lose" }).rift).toBeNull();
    expect(leaveRift(s).rift).toBeNull();
  });

  it("a win descends, records the best floor and pays rare drops without a story win", () => {
    const b = { ...createRiftBattle(base.party, 3), result: "win" };
    const rewarded = applyRewards({ ...base, inventory: {} }, b);
    expect(rewarded.inventory.mithril_ore).toBeGreaterThan(0);
    expect(rewarded.inventory.drake_scale).toBeGreaterThan(0);
    expect(rewarded.stats.wins).toBeUndefined();
    const next = afterRiftBattle({ ...rewarded, rift: { floor: 3 } }, b);
    expect(next.rift.floor).toBe(4);
    expect(next.riftBest).toBe(3);
  });

  it("story bosses drop a rift key", () => {
    const b = { result: "win", encounterId: "crypt_lord", units: [{ side: "party", id: "knight" }] };
    expect(applyRewards({ ...base, inventory: {} }, b).inventory[RIFT_KEY]).toBe(1);
  });

  it("loses when the floor's round limit is hit", () => {
    let b = createRiftBattle(base.party, 1);
    expect(b.maxRounds).toBeLessThan(MAX_ROUNDS);
    b = { ...b, round: b.maxRounds, turn: b.order.length - 1 };
    expect(endTurn(b).result).toBe("lose");
    expect(getUnit(b, "p:knight")).toBeDefined();
  });

  it("allows 30 rounds on boss floors before a loss", () => {
    const b = createRiftBattle(base.party, 5);
    expect(b.maxRounds).toBe(30);
    const lastTurn = { ...b, turn: b.order.length - 1 };
    const round30 = endTurn({ ...lastTurn, round: 29 });
    expect(round30.round).toBe(30);
    expect(round30.result).toBeNull();
    const expired = endTurn({ ...lastTurn, round: 30 });
    expect(expired.round).toBe(31);
    expect(expired.result).toBe("lose");
  });

  it("supplies buff the party, ward off modifiers and are spent once per run", () => {
    const inferno = Array.from({ length: 40 }, (_, i) => i + 1).find((f) => modifierOf(f)?.id === "inferno");
    const run = { ...enterRift(base, 0), inventory: { fire_ward: 1, rift_feast: 1 } };
    expect(canUseSupply({ ...run, inventory: {} }, "fire_ward")).toBe(false);
    const ready = useSupply(useSupply(run, "fire_ward"), "rift_feast");
    expect(ready.rift.supplies).toEqual(["fire_ward", "rift_feast"]);
    expect(ready.inventory.fire_ward).toBe(0);
    expect(canUseSupply(ready, "fire_ward")).toBe(false);
    const plain = createRiftBattle(base.party, inferno);
    const warded = createRiftBattle(base.party, inferno, 0, ready.rift.supplies);
    expect(plain.zones.length).toBeGreaterThan(0);
    expect(warded.zones).toEqual([]);
    const [a, b] = [plain, warded].map((x) => getUnit(x, "p:knight"));
    expect(b.maxHp).toBe(Math.round(a.maxHp * 1.15));
    expect(b.atk).toBe(Math.round(a.atk * 1.1));
  });

  it("unlocks rift achievements and migrates old saves", () => {
    expect(checkAchievements({ riftBest: 10 }).unlocked).toEqual(expect.arrayContaining(["rift_walker", "rift_delver"]));
    expect(migrate({ version: 3, location: "x", lastTick: 1 })).toMatchObject({ rift: null, riftBest: 0 });
  });
});
