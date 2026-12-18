import { describe, it, expect } from "vitest";
import world from "../data/locations.json";
import skills from "../data/skills.json";
import tree from "../data/skilltree.json";
import { classSkills, PASSIVES } from "../src/party.js";
import recipes from "../data/recipes.json";
import enemies from "../data/enemies.json";
import encounters from "../data/encounters.json";
import equipment from "../data/equipment.json";
import classes from "../data/classes.json";
import camp from "../data/camp.json";
import { existsSync } from "node:fs";
import { ITEM_ICONS } from "../src/items.js";
import { achievementDefs } from "../src/achievements.js";
import { PERKS } from "../src/perks.js";
import { FOREST_SLIME } from "../src/worldEncounter.js";

const locs = Object.entries(world.locations);

describe("game data integrity", () => {
  it("camp objects have valid footprints and obtainable material costs", () => {
    const produced = new Set(Object.values(skills.activities).flatMap((activity) => Object.keys(activity.yields)));
    for (const [id, object] of Object.entries(camp)) {
      expect(existsSync(`public/world/${id}.png`), id).toBe(true);
      expect(Number.isInteger(object.width) && object.width > 0, id).toBe(true);
      expect(Number.isInteger(object.height) && object.height > 0, id).toBe(true);
      if (id !== "chest") expect(Object.keys(object.cost).length, id).toBeGreaterThan(0);
      for (const [item, count] of Object.entries(object.cost)) {
        expect(produced.has(item), `${id} needs ${item}`).toBe(true);
        expect(Number.isSafeInteger(count) && count > 0, `${id}:${item}`).toBe(true);
      }
    }
  });

  it("every location has an icon and a background for its biome", () => {
    for (const [id, loc] of locs) {
      expect(existsSync(`public/locations/${id}.png`), `${id} icon`).toBe(true);
      expect(existsSync(`public/backgrounds/${loc.biome}.webp`), `${id} background`).toBe(true);
    }
  });

  it("every achievement and ascension perk has an icon", () => {
    for (const id of Object.keys(achievementDefs)) expect(existsSync(`public/achievements/${id}.png`), `${id} icon`).toBe(true);
    for (const id of Object.keys(PERKS)) expect(existsSync(`public/perks/${id}.png`), `${id} icon`).toBe(true);
  });

  it("routes point at real locations and are two-way", () => {
    for (const [id, loc] of locs) {
      for (const [to, ms] of Object.entries(loc.routes)) {
        expect(world.locations[to], `${id}->${to}`).toBeDefined();
        expect(world.locations[to].routes[id], `${to}->${id}`).toBe(ms);
      }
    }
  });

  it("every location only references defined activities, recipes and encounters", () => {
    for (const [id, loc] of locs) {
      for (const a of loc.activities ?? []) expect(skills.activities[a], `${id}:${a}`).toBeDefined();
      for (const r of loc.crafting ?? []) expect(recipes.recipes[r], `${id}:${r}`).toBeDefined();
      for (const e of loc.encounters ?? []) expect(encounters[e], `${id}:${e}`).toBeDefined();
    }
  });

  it("makes the new Foraging tiers available in their matching locations", () => {
    expect(world.locations.forest.activities).toContain("forage_sunleaf");
    expect(world.locations.marsh.activities).toContain("forage_dusk_mushroom");
    expect(skills.activities.forage_sunleaf.levelReq).toBe(5);
    expect(skills.activities.forage_dusk_mushroom.levelReq).toBe(8);
    expect(skills.activities.forage_sunleaf.rare).toEqual({ item: "glowcap", chance: 0.08 });
    expect(skills.activities.forage_dusk_mushroom.rare).toEqual({ item: "glowcap", chance: 0.12 });
  });

  it("makes the new Woodcutting tiers available in their matching forest locations", () => {
    expect(world.locations.forest.activities).toContain("chop_mature_oak");
    expect(world.locations.falls.activities).toContain("chop_ancient_ironbark");
    expect(skills.activities.chop_mature_oak.levelReq).toBe(5);
    expect(skills.activities.chop_ancient_ironbark.levelReq).toBe(8);
  });

  it("every encounter, activity and recipe is reachable somewhere", () => {
    const used = (key) => new Set(locs.flatMap(([, l]) => l[key] ?? []));
    for (const id of Object.keys(encounters)) expect(used("encounters").has(id) || id === FOREST_SLIME.id, id).toBe(true);
    for (const id of Object.keys(skills.activities)) expect(used("activities").has(id), id).toBe(true);
    for (const id of Object.keys(recipes.recipes)) expect(used("crafting").has(id), id).toBe(true);
  });

  it("encounters use real enemies, fit the spawn slots and every ingredient or gear piece is obtainable", () => {
    for (const [id, enc] of Object.entries(encounters)) {
      expect(enc.enemies.length, id).toBeLessThanOrEqual(6);
      for (const e of enc.enemies) expect(enemies[e], `${id}:${e}`).toBeDefined();
    }
    const produced = new Set([
      ...Object.values(skills.activities).flatMap((a) => Object.keys(a.yields)),
      ...Object.values(skills.activities).flatMap((a) => (a.rare ? [a.rare.item] : [])),
      ...Object.values(recipes.recipes).flatMap((r) => Object.keys(r.outputs)),
      ...Object.values(encounters).flatMap((e) => Object.keys(e.drops ?? {})),
    ]);
    for (const [id, r] of Object.entries(recipes.recipes))
      for (const k of Object.keys(r.inputs)) expect(produced.has(k), `${id} needs ${k}`).toBe(true);
    for (const item of Object.keys(equipment)) expect(produced.has(item), item).toBe(true);
  });

  it("classes have sprites, valid unlocks and obtainable recruit costs", () => {
    const produced = new Set([
      ...Object.values(skills.activities).flatMap((a) => Object.keys(a.yields)),
      ...Object.values(recipes.recipes).flatMap((r) => Object.keys(r.outputs)),
      ...Object.values(encounters).flatMap((e) => Object.keys(e.drops ?? {})),
    ]);
    for (const c of classes) {
      for (const view of ["front", "back"]) expect(existsSync(`public/sprites/${c.id}_${view}.png`), `${c.id} ${view}`).toBe(true);
      if (c.unlock) expect(classes.some((o) => o.id === c.unlock.class), `${c.id} unlock`).toBe(true);
      for (const k of Object.keys(c.cost)) expect(produced.has(k), `${c.id} cost ${k}`).toBe(true);
      expect(c.skills.length).toBeGreaterThan(0);
    }
  });

  it("every skill is well-formed", () => {
    const kinds = ["atk_up", "atk_down", "def_up", "def_down", "poison", "regen", "stun"];
    const all = [...classes.flatMap((c) => classSkills(c)), ...Object.values(enemies).flatMap((e) => e.skills)];
    for (const k of all) {
      expect(["attack", "heal", "buff", "debuff"], k.name).toContain(k.type);
      if (k.type === "attack" || k.type === "heal") expect(k.mult, k.name).toBeGreaterThan(0);
      if (k.type === "buff" || k.type === "debuff") expect(k.status, k.name).toBeDefined();
      if (k.status) {
        expect(kinds, k.name).toContain(k.status.kind);
        expect(k.status.turns, k.name).toBeGreaterThan(0);
      }
    }
  });

  it("every encounter has a biome with tiles", () => {
    for (const [id, enc] of Object.entries(encounters))
      for (const v of ["a", "b", "wall"]) expect(existsSync(`public/tiles/${enc.biome}_${v}.png`), `${id} ${enc.biome}_${v}`).toBe(true);
  });

  it("enemies have sprites", () => {
    for (const id of Object.keys(enemies)) expect(existsSync(`public/sprites/${id}_enemy.png`), id).toBe(true);
    for (const id of Object.keys(enemies)) expect(existsSync(`public/sprites/${id}_enemy_anim.png`), `${id} frames`).toBe(true);
    for (const c of classes) expect(existsSync(`public/sprites/${c.id}_front_anim.png`), `${c.id} frames`).toBe(true);
  });

  it("equipment is well-formed and every job can wield some weapon", () => {
    for (const [id, e] of Object.entries(equipment)) {
      expect(["weapon", "armor", "accessory"], id).toContain(e.slot);
      if (e.slot === "weapon") expect(e.type, id).toBeTruthy();
    }
    const types = new Set(Object.values(equipment).map((e) => e.type));
    for (const c of classes) expect(c.weaponTypes.some((t) => types.has(t)), `${c.id} has no craftable weapon`).toBe(true);
  });

  it("skill tree prerequisites and passives are consistent", () => {
    for (const c of classes) {
      const names = classSkills(c).map((k) => k.name);
      expect(new Set(names).size, c.id).toBe(names.length);
      expect(tree.extra[c.id]?.length, c.id).toBeGreaterThanOrEqual(3);
      for (const k of classSkills(c)) if (k.requires) expect(names, `${c.id}:${k.name}`).toContain(k.requires);
    }
    for (const p of PASSIVES) {
      if (p.requires) expect(PASSIVES.some((x) => x.id === p.requires && (!x.job || x.job === p.job)), p.id).toBe(true);
      if (p.job) expect(classes.some((c) => c.id === p.job), p.id).toBe(true);
      for (const k of Object.keys(p.bonus ?? {})) expect(["hp", "atk", "def", "spd", "move"]).toContain(k);
      for (const k of Object.keys(p.perk ?? {})) expect(["regen", "counter", "jp"]).toContain(k);
    }
  });

  it("every endgame tier item has an icon file", () => {
    for (const k of Object.keys(equipment).filter((k) => /^(mithril|dragon|starforged|star_)/.test(k))) expect(ITEM_ICONS.has(k), k).toBe(true);
    for (const k of ITEM_ICONS) expect(existsSync(`public/items/${k}.png`), k).toBe(true);
  });
});
