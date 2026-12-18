import { describe, it, expect } from "vitest";
import world from "../data/locations.json";
import classes from "../data/classes.json";
import equipment from "../data/equipment.json";
import { ensureGoals } from "../src/goals.js";
import { newState } from "../src/save.js";
import { ctx } from "../src/ui/ctx.js";
import { renderMap, renderLocInfo } from "../src/ui/world.js";
import { renderHere } from "../src/ui/here.js";
import { renderParty } from "../src/ui/party.js";
import { renderBag } from "../src/ui/bag.js";
import { renderQuests } from "../src/ui/quests.js";

const inventory = Object.fromEntries(["herb", "oak_log", "iron_ore", "iron_bar", "trout", "healing_potion", ...Object.keys(equipment)].map((k) => [k, 3]));
const full = () => ({
  ...newState(world.start),
  gold: 500,
  inventory,
  party: classes.map((c) => ({ id: c.id, xp: 5000, jp: 500 })),
  quests: { done: [] },
});

const clean = (html) => {
  expect(html).toBeTypeOf("string");
  expect(html.length).toBeGreaterThan(0);
  expect(html).not.toMatch(/undefined|NaN|\[object/);
};

describe("view modules", () => {
  it("shows exact skill progress, unlocks and locations without changing the save", () => {
    ctx.state = { ...newState("harbor", 100), skills: { mining: 50 }, inventory: {} };
    const before = structuredClone(ctx.state);
    const html = renderBag();
    expect(html).toContain("50 total XP · 150 XP to Lv 3");
    expect(html).toContain("Next unlock at Lv 3: Mine iron.");
    expect(html).toContain("Sunken Ruins");
    expect(html).toContain("region locked");
    expect(html).toContain("Ingredients and location access also required.");
    expect(ctx.state).toEqual(before);
    ctx.state = { ...ctx.state, skills: { mining: 10000 } };
    expect(renderBag()).toContain("All current skill-level unlocks reached.");
  });

  it("renders the world map and every location's info", () => {
    ctx.state = full();
    ctx.ui = { tab: "world", sub: null, sel: world.start, member: null, recruiting: false };
    ctx.busy = () => false;
    clean(renderMap());
    for (const id of Object.keys(world.locations)) {
      ctx.ui.sel = id;
      clean(renderLocInfo());
    }
  });

  it("renders every location action tab", () => {
    for (const id of Object.keys(world.locations)) {
      ctx.state = { ...full(), location: id };
      for (const sub of ["gather", "craft", "market", "mystic", "battle"]) {
        ctx.ui = { tab: "here", sub, sel: id, member: null, recruiting: false };
        clean(renderHere());
      }
    }
  });

  it("offers exploration only in Whisperwood and shows adjacent gathering", () => {
    ctx.state = { ...full(), location: "forest" };
    ctx.ui = { tab: "here", sub: "explore", explore: { x: 1, y: 1 } };
    expect(renderHere()).toContain("Oak tree: Chop oak");
    expect(renderHere()).toContain('data-act="explore-gather"');
    ctx.state = { ...full(), location: "harbor" };
    expect(renderHere()).not.toContain('data-act="explore-move"');
  });

  it("shows level-gated Woodcutting activities in their locations", () => {
    ctx.state = { ...full(), location: "forest", skills: { woodcutting: 450 } };
    ctx.ui = { tab: "here", sub: "gather", sel: "forest" };
    let html = renderHere();
    expect(html).toContain("Chop mature oak");
    expect(html).toContain("Woodcutting Lv 5");
    expect(html).toContain('data-id="chop_mature_oak" disabled');

    ctx.state = { ...ctx.state, location: "falls", skills: { woodcutting: 2450 } };
    ctx.ui.sel = "falls";
    html = renderHere();
    expect(html).toContain("Chop ancient ironbark");
    expect(html).toContain('data-id="chop_ancient_ironbark"');
    expect(html).not.toContain('data-id="chop_ancient_ironbark" disabled');
  });

  it("renders the Mystic with worn and bagged pieces, a set bonus and the rift panel", () => {
    const piece = (uid, base) => ({ uid, base, rarity: "legendary", power: "execute", affixes: { atk: 3, crit: 9 } });
    ctx.state = { ...full(), location: "keep", rift: { floor: 4 }, gear: [piece("g1", "iron_sword")],
      party: [{ id: "knight", xp: 5000, equip: { weapon: piece("g2", "dragonbone_blade"), armor: "dragonbone_mail" } }] };
    ctx.ui = { tab: "here", sub: "mystic", sel: "keep", member: "knight", recruiting: false };
    expect(renderHere()).toContain("worn by");
    clean(renderHere());
    ctx.ui.sub = "battle";
    expect(renderHere()).toContain("Fight floor 4");
    ctx.ui = { tab: "party", sub: null, sel: "keep", member: "knight", recruiting: false };
    expect(renderParty()).toContain("Drake Panoply");
  });

  it("renders paragon points and ascension perks", () => {
    ctx.state = { ...full(), ascensions: 2, perks: { vigor: 1 }, party: [{ id: "knight", xp: 60000 }] };
    ctx.ui = { tab: "party", sub: null, sel: "keep", member: "knight", recruiting: false };
    expect(renderParty()).toContain("Paragon");
    clean(renderParty());
    const q = renderQuests();
    expect(q).toContain("Ascension perks");
    ctx.state = ensureGoals(ctx.state, Date.UTC(2026, 0, 5));
    expect(renderQuests()).toContain("Daily goals");
    clean(q);
  });

  it("renders the sheet for every job and the recruit list", () => {
    ctx.state = full();
    for (const c of classes) {
      ctx.ui = { tab: "party", sub: null, sel: world.start, member: c.id, recruiting: false };
      clean(renderParty());
    }
    ctx.ui.recruiting = true;
    clean(renderParty());
  });

  it("renders bag and quests, including empty saves", () => {
    for (const state of [full(), newState(world.start)]) {
      ctx.state = state;
      clean(renderBag());
      clean(renderQuests());
    }
  });
});

describe("item icons", () => {
  it("every item, tool and ingredient the game can show has an icon file", async () => {
    const { existsSync } = await import("node:fs");
    const { ITEM_ICONS } = await import("../src/items.js");
    const eco = (await import("../data/economy.json")).default;
    const recipes = (await import("../data/recipes.json")).default.recipes;
    const acts = (await import("../data/skills.json")).default.activities;
    const ids = new Set([...Object.keys(eco.tools), ...Object.keys((await import("../data/equipment.json")).default)]);
    for (const r of Object.values(recipes)) [...Object.keys(r.inputs), ...Object.keys(r.outputs)].forEach((k) => ids.add(k));
    for (const a of Object.values(acts)) { Object.keys(a.yields).forEach((k) => ids.add(k)); if (a.rare) ids.add(a.rare.item); }
    const missing = [...ids].filter((k) => !ITEM_ICONS.has(k) || !existsSync(`public/items/${k}.png`));
    expect(missing).toEqual([]);
  });
});
