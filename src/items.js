import equipment from "../data/equipment.json";
import recipes from "../data/recipes.json";
import { baseId, statsOf, affixText } from "./loot.js";

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const itemName = (k) => cap(k.replace(/_/g, " "));
// Items with AI-generated pixel-art icons in public/items/<id>.png
export const ITEM_ICONS = new Set([
  "mithril_ore", "mithril_bar", "mithril_sword", "mithril_knuckles", "mithril_dagger", "mithril_bow", "mithril_staff", "mithril_spear",
  "mithril_mail", "mithril_ring", "drake_scale", "star_shard", "dragonbone_blade", "dragonbone_mail", "dragon_fang",
  "starforged_blade", "starforged_plate", "star_pendant",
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
