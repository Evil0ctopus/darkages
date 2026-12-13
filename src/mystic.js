import equipment from "../data/equipment.json";
import { AFFIXES, RARITY_ORDER, affixPool, rollAffix, RARITIES } from "./loot.js";
import { isShopHere, goldOf } from "./economy.js";

export const MAX_ENCHANT = 3;

// A rolled piece lives in the bag (state.gear) or on a party member. Returns its place or null.
export function findPiece(state, uid) {
  const inBag = (state.gear ?? []).find((g) => g.uid === uid);
  if (inBag) return { inst: inBag };
  for (const m of state.party ?? []) {
    for (const [slot, ref] of Object.entries(m.equip ?? {})) if (ref && typeof ref === "object" && ref.uid === uid) return { inst: ref, member: m.id, slot };
  }
  return null;
}

function replacePiece(state, uid, inst) {
  const at = findPiece(state, uid);
  if (at.member) {
    return { ...state, party: state.party.map((m) => (m.id === at.member ? { ...m, equip: { ...m.equip, [at.slot]: inst } } : m)) };
  }
  return { ...state, gear: state.gear.map((g) => (g.uid === uid ? inst : g)) };
}

export const enchantCost = (inst) => {
  const n = (inst.ench ?? 0) + 1;
  return { gold: 200 * n, items: { mithril_bar: 2 * n, star_shard: n } };
};

export const rerollCost = (inst) => ({ gold: 300 * (1 + RARITY_ORDER.indexOf(inst.rarity)), items: { star_shard: 1, drake_scale: 2 } });

function affordable(state, cost) {
  return goldOf(state) >= cost.gold && Object.entries(cost.items).every(([k, n]) => (state.inventory?.[k] ?? 0) >= n);
}

function pay(state, cost) {
  const inventory = { ...state.inventory };
  for (const [k, n] of Object.entries(cost.items)) inventory[k] -= n;
  return { ...state, gold: goldOf(state) - cost.gold, inventory };
}

export function canEnchant(state, uid, key) {
  const inst = findPiece(state, uid)?.inst;
  return !!inst && isShopHere(state) && inst.affixes?.[key] !== undefined && (inst.ench ?? 0) < MAX_ENCHANT && affordable(state, enchantCost(inst));
}

// Raises one existing affix by about a quarter; each piece can be enchanted MAX_ENCHANT times.
export function enchant(state, uid, key) {
  if (!canEnchant(state, uid, key)) return state;
  const inst = findPiece(state, uid).inst;
  const value = inst.affixes[key];
  const next = { ...inst, ench: (inst.ench ?? 0) + 1, affixes: { ...inst.affixes, [key]: value + Math.max(1, Math.ceil(value / 4)) } };
  return replacePiece(pay(state, enchantCost(inst)), uid, next);
}

export function canReroll(state, uid, key) {
  const inst = findPiece(state, uid)?.inst;
  return !!inst && isShopHere(state) && inst.affixes?.[key] !== undefined && affordable(state, rerollCost(inst));
}

// Replaces one affix with a different one valid for the slot, freshly rolled.
export function reroll(state, uid, key, rng = Math.random, defs = equipment) {
  if (!canReroll(state, uid, key)) return state;
  const inst = findPiece(state, uid).inst;
  const def = defs[inst.base];
  const pool = affixPool(def.slot).filter((k) => k === key || inst.affixes[k] === undefined);
  const pick = pool[Math.floor(rng() * pool.length)];
  const { [key]: _old, ...rest } = inst.affixes;
  const next = { ...inst, affixes: { ...rest, [pick]: rollAffix(pick, def, rng, RARITIES[inst.rarity].boost) } };
  return replacePiece(pay(state, rerollCost(inst)), uid, next);
}

export const pieceAffixes = (inst) => Object.entries(inst.affixes ?? {}).map(([k, v]) => ({ key: k, value: v, label: AFFIXES[k].label, unit: AFFIXES[k].unit ?? "" }));

// Every rolled piece the player owns, bagged or worn.
export function allPieces(state) {
  const worn = (state.party ?? []).flatMap((m) => Object.values(m.equip ?? {}).filter((r) => r && typeof r === "object").map((inst) => ({ inst, worn: m.id })));
  return [...worn, ...(state.gear ?? []).map((inst) => ({ inst }))].filter(({ inst }) => Object.keys(inst.affixes ?? {}).length);
}
