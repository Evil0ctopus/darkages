import equipment from "../data/equipment.json";
import recipes from "../data/recipes.json";
import { baseId, statsOf, affixText } from "./loot.js";

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const itemName = (k) => cap(k.replace(/_/g, " "));
// Items with AI-generated pixel-art icons in public/items/<id>.png
export const ITEM_ICONS = new Set([
  "aegis_draught", "bog_ward", "bogroot", "bone_amulet", "bone_blade", "bone_dust", "cooked_minnow", "copper_axe", "copper_bar", "copper_dagger",
  "copper_knuckles", "copper_mail", "copper_ore", "copper_pickaxe", "copper_sickle", "copper_sword", "dragon_fang",
  "dragonbone_blade", "dragonbone_mail", "drake_scale", "ember_blade", "ember_charm", "ember_core", "ember_plate", "ectoplasm", "eel", "emberfin", "fire_ward", "fen_charm", "glowcap", "grilled_pike",
  "grilled_trout", "healing_potion", "herb", "iron_axe", "iron_bar", "iron_dagger", "iron_knuckles", "iron_mail", "iron_ore",
  "iron_pickaxe", "iron_sickle", "iron_spear", "iron_sword", "ironbark_bow", "ironbark_log", "ironbark_rod", "ironbark_staff",
  "ironbark_vest", "minnow", "mithril_bar", "mithril_bow", "mithril_dagger", "mithril_knuckles", "mithril_mail", "mithril_ore",
  "mithril_ring", "mithril_spear", "mithril_staff", "mithril_sword", "mushroom", "oak_log", "oak_rod", "pearl", "pike",
  "raw_gem", "rift_feast", "rift_key", "salmon", "silver_bar", "silver_mail", "silver_ore", "silver_ring", "silver_sword", "spirit_cloak", "star_pendant",
  "star_shard", "starforged_blade", "starforged_plate", "swift_boots", "tide_pendant", "trout",
]);
export const isGear = (k) => !!equipment[k];

const CONSUMABLE_SKILLS = new Set(["cooking", "alchemy"]);
const consumables = new Set(
  Object.values(recipes.recipes).filter((r) => CONSUMABLE_SKILLS.has(r.skill)).flatMap((r) => Object.keys(r.outputs)),
);

export const CATEGORIES = [["material", "Materials"], ["consumable", "Food & potions"], ["gear", "Gear"]];
export const itemCategory = (k) => (isGear(k) ? "gear" : consumables.has(k) ? "consumable" : "material");

const STAT_LABELS = { atk: "ATK", def: "DEF", hp: "HP", spd: "SPD", move: "MOVE" };

export function statText(k, defs = equipment) {
  const e = defs[k];
  if (!e) return "";
  return Object.keys(STAT_LABELS).filter((s) => e[s]).map((s) => `${STAT_LABELS[s]} ${e[s] > 0 ? "+" : ""}${e[s]}`).join(", ");
}

export const gearKind = (k, defs = equipment) => (defs[k] ? (defs[k].slot === "weapon" ? `${cap(defs[k].type)} weapon` : cap(defs[k].slot)) : "");

// Stat line for a plain id or a rolled piece, including its affixes.
export function gearText(ref, defs = equipment) {
  const stats = statsOf(baseId(ref), defs);
  const base = Object.keys(STAT_LABELS).filter((s) => stats[s]).map((s) => `${STAT_LABELS[s]} ${stats[s] > 0 ? "+" : ""}${stats[s]}`).join(", ");
  const extra = affixText(ref);
  return [base, extra].filter(Boolean).join(" · ");
}
export const refName = (ref) => itemName(baseId(ref));
