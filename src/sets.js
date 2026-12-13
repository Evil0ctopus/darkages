import sets from "../data/sets.json";
import { baseId, STAT_KEYS } from "./loot.js";

export const SET_DEFS = sets;

export function setOf(base, defs = sets) {
  return Object.keys(defs).find((id) => defs[id].pieces.includes(base)) ?? null;
}

// Equipped pieces counted per set.
export function setCounts(member, defs = sets) {
  const counts = {};
  for (const ref of Object.values(member.equip ?? {})) {
    const id = setOf(baseId(ref), defs);
    if (id) counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}

// Every threshold at or below the equipped count applies. Returns summed stats, battle effects and a list for display.
export function setBonuses(member, defs = sets) {
  const stats = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
  const fx = {};
  const active = [];
  for (const [id, count] of Object.entries(setCounts(member, defs))) {
    const tiers = Object.keys(defs[id].bonuses).map(Number).filter((n) => n <= count);
    for (const n of tiers) {
      const { fx: extra = {}, ...plain } = defs[id].bonuses[n];
      for (const [k, v] of Object.entries(plain)) stats[k] += v;
      for (const [k, v] of Object.entries(extra)) fx[k] = (fx[k] ?? 0) + v;
    }
    active.push({ id, name: defs[id].name, count, total: defs[id].pieces.length, tiers });
  }
  return { stats, fx, active };
}

const FX_LABELS = { crit: "% crit", lifesteal: "% life steal", thorns: "% thorns", venom: " venom" };
const STAT_LABELS = { atk: "ATK", def: "DEF", hp: "HP", spd: "SPD", move: "MOVE" };

export function bonusText(bonus) {
  const { fx = {}, ...plain } = bonus;
  return [...Object.entries(plain).map(([k, v]) => `+${v} ${STAT_LABELS[k]}`), ...Object.entries(fx).map(([k, v]) => `+${v}${FX_LABELS[k]}`)].join(", ");
}
