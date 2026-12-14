import { describe, it, expect } from "vitest";
import { createBattle } from "../src/battle.js";
import { aiTurn } from "../src/battleAi.js";

// Auto-plays a full party (AI on both sides) so progression gates stay meaningful when stats change.
const xpFor = (lv) => 50 * (lv - 1) ** 2;
const WEAPON = { knight: "iron_sword", archer: "ironbark_bow", white_healer: "ironbark_staff", black_mage: "ironbark_staff" };
const MITHRIL = { knight: "mithril_sword", archer: "mithril_bow", white_healer: "mithril_staff", black_mage: "mithril_staff" };
const EMBER = { knight: "ember_blade", archer: "mithril_bow", white_healer: "mithril_staff", black_mage: "mithril_staff" };
const gear = { ember: (id) => ({ armor: "ember_plate", weapon: EMBER[id], accessory: "ember_charm" }), mithril: (id) => ({ armor: "mithril_mail", weapon: MITHRIL[id] }), none: () => ({}), copper: () => ({ armor: "copper_mail" }), iron: (id) => ({ armor: "iron_mail", weapon: WEAPON[id] }) };

function wins(encounter, level, tier) {
  let b = createBattle(Object.keys(WEAPON).map((id) => ({ id, xp: xpFor(level), equip: gear[tier](id) })), encounter);
  for (let i = 0; i < 2000 && !b.result; i++) b = aiTurn(b);
  return b.result === "win";
}

describe("progression gates", () => {
  it("keep gate needs gear: a bare level 4 party loses, an iron-geared one wins", () => {
    expect(wins("keep_gate", 4, "none")).toBe(false);
    expect(wins("keep_gate", 4, "iron")).toBe(true);
  });

  it("the Crypt Lord's Court punishes an underprepared party", () => {
    expect(wins("crypt_lord", 3, "none")).toBe(false);
    expect(wins("crypt_lord", 4, "none")).toBe(false);
    expect(wins("crypt_lord", 5, "iron")).toBe(true);
  });

  it("the Ember Drake is a late boss", () => {
    expect(wins("drake_roost", 2, "iron")).toBe(false);
    expect(wins("drake_roost", 6, "copper")).toBe(false);
    expect(wins("drake_roost", 8, "iron")).toBe(true);
  });

  it("the Ashen Gauntlet is the post-drake endgame fight", () => {
    expect(wins("ashen_gauntlet", 6, "iron")).toBe(false);
    expect(wins("ashen_gauntlet", 12, "none")).toBe(false);
    expect(wins("ashen_gauntlet", 10, "iron")).toBe(true);
  });

  it("Starfall Spire is post-game: iron gear fails, a high-level mithril party beats the Void Seraph", () => {
    expect(wins("starfall_patrol", 10, "iron")).toBe(false);
    expect(wins("starfall_patrol", 18, "mithril")).toBe(true);
    expect(wins("void_seraph", 24, "iron")).toBe(false);
    expect(wins("void_seraph", 10, "mithril")).toBe(false);
    expect(wins("void_seraph", 18, "mithril")).toBe(true);
  });

  it("Emberfall Caldera is gated by gear: mithril struggles, ember gear beats the Tyrant", () => {
    expect(wins("cinder_swarm", 14, "iron")).toBe(false);
    expect(wins("cinder_swarm", 18, "mithril")).toBe(true);
    expect(wins("magma_guard", 18, "mithril")).toBe(false);
    expect(wins("magma_guard", 14, "ember")).toBe(true);
    expect(wins("caldera_tyrant", 22, "mithril")).toBe(false);
    expect(wins("caldera_tyrant", 10, "ember")).toBe(false);
    expect(wins("caldera_tyrant", 22, "ember")).toBe(true);
  });

  it("Frostveil Reach sits past the Caldera: the wyrm needs more than a level 22 ember party", () => {
    expect(wins("frost_patrol", 22, "mithril")).toBe(false);
    expect(wins("frost_patrol", 22, "ember")).toBe(true);
    expect(wins("glacial_wyrm", 22, "ember")).toBe(false);
    expect(wins("glacial_wyrm", 30, "ember")).toBe(true);
  });

  it("optional fights stay in their tier: easy early, elite late", () => {
    expect(wins("crab_clan", 3, "none")).toBe(true);
    expect(wins("bear_den", 3, "none")).toBe(true);
    expect(wins("reef_raiders", 3, "none")).toBe(true);
    expect(wins("knights_vigil", 2, "none")).toBe(false);
    expect(wins("knights_vigil", 4, "iron")).toBe(true);
  });
});

describe("every job is playable", () => {
  it("a level 3 pair of any job with a partner support beats the Slime Swarm", async () => {
    const { default: classes } = await import("../data/classes.json");
    const failed = [];
    for (const c of classes) {
      const partner = c.id === "white_healer" ? "knight" : "white_healer";
      let b = createBattle([{ id: c.id, xp: xpFor(3) }, { id: partner, xp: xpFor(3) }], "slime_swarm");
      for (let i = 0; i < 2000 && !b.result; i++) b = aiTurn(b);
      if (b.result !== "win") failed.push(c.id);
    }
    expect(failed).toEqual([]);
  });
});
