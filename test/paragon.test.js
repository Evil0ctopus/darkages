import { describe, it, expect } from "vitest";
import { memberLevel, paragonLevel, paragonPoints, spendParagon, passiveTotals, battleParty, LEVEL_CAP, CAP_XP, PARAGON_XP } from "../src/party.js";
import { buyPerk, perkPoints, canBuyPerk, PERKS } from "../src/perks.js";
import { ascend } from "../src/prestige.js";
import { createBattle, applyRewards, memberStats } from "../src/battle.js";
import { toolMultiplier } from "../src/economy.js";
import { addGear } from "../src/loot.js";
import { checkAchievements } from "../src/achievements.js";

describe("paragon levels", () => {
  it("caps the level and turns extra XP into endless paragon levels", () => {
    expect(memberLevel({ xp: 1e9 })).toBe(LEVEL_CAP);
    expect(memberLevel({ xp: CAP_XP })).toBe(LEVEL_CAP);
    expect(paragonLevel({ xp: CAP_XP + PARAGON_XP - 1 })).toBe(0);
    expect(paragonLevel({ xp: CAP_XP + PARAGON_XP })).toBe(1);
    expect(paragonLevel({ xp: CAP_XP + PARAGON_XP * 100 ** 2 })).toBe(100);
  });

  it("spends points on stats that show up in battle, never more than earned", () => {
    let s = { party: [{ id: "knight", xp: CAP_XP + PARAGON_XP * 4 }] };
    expect(paragonPoints(s.party[0])).toBe(2);
    const before = memberStats(s.party[0]).total;
    s = spendParagon(spendParagon(s, "knight", "hp"), "knight", "atk");
    expect(spendParagon(s, "knight", "def")).toBe(s);
    expect(passiveTotals(s.party[0]).bonus).toMatchObject({ hp: 5, atk: 1 });
    const after = memberStats(s.party[0]).total;
    expect(after.hp - before.hp).toBe(5);
    expect(after.atk - before.atk).toBe(1);
  });
});

describe("ascension perks", () => {
  const s = { ascensions: 2, party: [{ id: "knight", xp: 0 }], perks: {} };

  it("cost one point per rank, bounded by points and max rank", () => {
    let n = buyPerk(buyPerk(s, "vigor"), "might");
    expect(perkPoints(n)).toBe(0);
    expect(buyPerk(n, "fortune")).toBe(n);
    expect(canBuyPerk({ ascensions: 9, perks: { vigor: PERKS.vigor.max } }, "vigor")).toBe(false);
  });

  it("boost stats, gold, gathering speed and gear luck", () => {
    const perks = { vigor: 5, might: 5, fortune: 2, gatherer: 4, lucky: 5 };
    const base = memberStats({ id: "knight", xp: 0 }).total;
    const [m] = battleParty({ ...s, perks });
    const boosted = memberStats(m).total;
    expect(boosted.hp).toBe(Math.round(base.hp * 1.25));
    expect(boosted.atk).toBe(Math.round(base.atk * 1.2));
    expect(toolMultiplier({ perks }, "mining")).toBeCloseTo(0.8);
    const win = { result: "win", encounterId: "slime_swarm", units: [{ side: "party", id: "knight" }] };
    const plain = applyRewards({ party: s.party }, win).gold;
    expect(applyRewards({ party: s.party, perks }, win).gold).toBeGreaterThan(plain);
    // 0.55 is a common roll normally, but a magic one with doubled non-common odds
    const roll = (state) => addGear({ ...state, gear: [] }, "iron_sword", () => 0.55).inst.rarity;
    expect(roll({})).toBe("common");
    expect(roll({ perks })).not.toBe("common");
    expect(createBattle(battleParty({ ...s, perks }), "slime_swarm").units[0].maxHp).toBe(boosted.hp);
  });

  it("survive ascending and grant starting gold", () => {
    const done = { location: "keep", lastTick: 1, quests: { done: ["ember_drake"] }, ascensions: 1, perks: { headstart: 2, vigor: 1 }, party: [{ id: "knight" }] };
    const next = ascend(done, "harbor", 5);
    expect(next).toMatchObject({ perks: { headstart: 2, vigor: 1 }, gold: 300, ascensions: 2 });
    expect(ascend({ ...done, perks: {} }, "harbor", 5).gold).toBeUndefined();
  });

  it("unlock paragon and perk achievements", () => {
    const r = checkAchievements({ party: [{ id: "knight", xp: CAP_XP + PARAGON_XP }], perks: { vigor: 5 } });
    expect(r.unlocked).toEqual(expect.arrayContaining(["paragon_1", "perks_5"]));
  });
});
