import { describe, it, expect } from "vitest";
import world from "../data/locations.json";
import classes from "../data/classes.json";
import equipment from "../data/equipment.json";
import { ensureGoals } from "../src/goals.js";
import { newState } from "../src/save.js";
import { ctx } from "../src/ui/ctx.js";
import { renderMap, renderLocInfo } from "../src/ui/world.js";
import { renderCraft, renderHere } from "../src/ui/here.js";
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

  it("shows sources and recipe uses for bag items without changing inventory", () => {
    ctx.state = { ...newState("harbor"), inventory: { herb: 2, healing_potion: 1 } };
    const before = structuredClone(ctx.state);
    const html = renderBag();
    expect(html).toContain("Sources &amp; uses");
    expect(html).toContain("Forage herbs (Foraging Lv 1): Whisperwood");
    expect(html).toContain("Brew healing potion (Alchemy Lv 1): Whisperwood");
    expect(html).toContain("Buy for 5g: Port Haven, Ashen Keep (region locked)");
    expect(html).toContain("Quest reward: A Hungry Harbor: Port Haven");
    expect(ctx.state).toEqual(before);
  });

  it("explains item-delivery quests and gathering-tool upgrades", () => {
    ctx.state = { ...newState("harbor"), inventory: { minnow: 3, iron_bar: 2 } };
    const html = renderBag();
    expect(html).toContain("Deliver 5 Minnow for A Hungry Harbor: Port Haven");
    expect(html).toContain("Iron axe (40% faster Woodcutting): 3 Iron bar + 150g at a market");
    expect(html).toContain("Quest reward: The Road to Ashen Keep: Whisperwood (quest locked)");
    ctx.state = { ...ctx.state, tools: ["iron_axe"] };
    expect(renderBag()).toContain("Iron axe (owned): already owned");
  });

  it("shows missing quest items, sources, the route to turn in and reward", () => {
    ctx.state = { ...newState("forest"), inventory: { minnow: 2 } };
    const before = structuredClone(ctx.state);
    const html = renderQuests();
    expect(html).toContain("Gather 3 Minnow.");
    expect(html).toContain("Fish minnows (Fishing Lv 1): Port Haven, Whisperwood");
    expect(html).toContain("Turn in at <b>Port Haven</b> · Route: Whisperwood → Port Haven (30s total)");
    expect(html).toContain("Reward: 30g, 1 Healing potion");
    expect(ctx.state).toEqual(before);
  });

  it("points to battle, skill-training and recruitment objectives", () => {
    ctx.state = {
      ...newState("harbor"),
      party: [{ id: "knight", xp: 0 }],
      quests: { done: ["first_catch", "muster"] },
    };
    const html = renderQuests();
    expect(html).toContain("Fight Wolf Pack from the Battle tab at Whisperwood");
    expect(html).toContain("Train Smithing to level 3");
    expect(html).toContain("Smelt copper bar (Lv 1): Sunken Ruins");
    expect(html).not.toContain("Forge starforged blade");
    ctx.state = { ...ctx.state, quests: { done: ["first_catch"] } };
    expect(renderQuests()).toContain("Add 1 more hero in Party → Recruit.");
  });

  it("finds an open multi-leg turn-in route after the required quest unlocks it", () => {
    ctx.state = {
      ...newState("harbor"),
      quests: { done: ["first_catch", "muster", "wolves", "road_to_keep"] },
    };
    const html = renderQuests();
    expect(html).toContain("Siege of the Keep Gate");
    expect(html).toContain("Port Haven → Whisperwood → Ashen Keep (2m 30s total)");
    expect(html).not.toContain("complete “The Road to Ashen Keep” to open Ashen Keep");
  });

  it("explains missing ingredients and their gathering, crafting, battle and market sources", () => {
    ctx.state = { ...newState("harbor"), inventory: { minnow: 1 } };
    const before = structuredClone(ctx.state);
    const html = renderCraft();
    expect(html).toContain("Missing: 1 Minnow.");
    expect(html).toContain("Fish minnows (Fishing Lv 1): Port Haven, Whisperwood");
    expect(html).toContain("Buy for 5g: Port Haven, Ashen Keep (region locked)");
    expect(html).toMatch(/data-id="cook_minnow" disabled/);
    expect(ctx.state).toEqual(before);

    ctx.state = { ...newState("ruins"), inventory: {} };
    const ruins = renderCraft();
    expect(ruins).toContain("Smelt copper bar (Smithing Lv 1): Sunken Ruins");
    expect(ruins).toContain("Defeat Wolf Pack: Whisperwood");
    expect(ruins).toContain("Chop ironbark (Woodcutting Lv 3)");
    expect(ruins).toContain("region locked");
  });

  it("labels rare sources and does not report paid ingredients as missing during a craft", () => {
    ctx.state = { ...newState("keep"), inventory: {} };
    expect(renderCraft()).toContain("Mine copper (Mining Lv 1, 3% chance): Sunken Ruins");

    ctx.state = { ...newState("harbor"), inventory: {}, craft: { id: "cook_minnow", elapsed: 0 } };
    const active = renderCraft().split('data-id="cook_minnow"')[0];
    expect(active).toContain("Materials for this cycle have already been used.");
    expect(active).not.toContain("Missing:");
    expect(active).toContain('data-act="craft"');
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
