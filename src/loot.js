import equipment from "../data/equipment.json";

// Rolled gear is an instance { uid, base, rarity, affixes }. Plain string ids (old saves, quest rewards) still work and count as common.
export const RARITIES = {
  common: { label: "Common", color: "#c9cde6", affixes: 0, weight: 60, boost: 1, sell: 1 },
  magic: { label: "Magic", color: "#6fa8ff", affixes: 1, weight: 28, boost: 1, sell: 1.3 },
  rare: { label: "Rare", color: "#ffd45e", affixes: 2, weight: 10, boost: 1.25, sell: 2 },
  legendary: { label: "Legendary", color: "#ff8a3d", affixes: 3, weight: 2, boost: 1.6, sell: 4 },
};
export const RARITY_ORDER = Object.keys(RARITIES);

// kind "stat" adds to a battle stat; "fx" is a battle effect. `scale` multiplies with the item's power tier.
export const AFFIXES = {
  atk: { label: "ATK", kind: "stat", slots: ["weapon", "accessory"], min: 1, max: 2, scale: true },
  def: { label: "DEF", kind: "stat", slots: ["armor", "accessory"], min: 1, max: 2, scale: true },
  hp: { label: "HP", kind: "stat", slots: ["armor", "accessory"], min: 3, max: 6, scale: true },
  spd: { label: "SPD", kind: "stat", slots: ["weapon", "accessory"], min: 1, max: 2, scale: false },
  crit: { label: "Crit chance", kind: "fx", unit: "%", slots: ["weapon", "accessory"], min: 8, max: 15, scale: false },
  lifesteal: { label: "Life steal", kind: "fx", unit: "%", slots: ["weapon", "accessory"], min: 8, max: 14, scale: false },
  thorns: { label: "Thorns", kind: "fx", unit: "%", slots: ["armor", "accessory"], min: 12, max: 25, scale: false },
  venom: { label: "Venom", kind: "fx", unit: "", slots: ["weapon"], min: 1, max: 2, scale: true, mult: 0.7 },
};
export const STAT_KEYS = ["atk", "def", "hp", "spd", "move"];

const isInstance = (ref) => !!ref && typeof ref === "object";
export const baseId = (ref) => (isInstance(ref) ? ref.base : ref);
export const rarityOf = (ref) => (isInstance(ref) ? ref.rarity : "common");
const power = (def) => (def.atk ?? 0) + (def.def ?? 0) + (def.hp ?? 0) / 2;
const between = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

export function rollRarity(rng = Math.random, luck = 0) {
  const weights = RARITY_ORDER.map((k) => [k, RARITIES[k].weight * (k === "common" ? 1 : 1 + luck)]);
  let roll = rng() * weights.reduce((t, [, w]) => t + w, 0);
  for (const [k, w] of weights) if ((roll -= w) < 0) return k;
  return "common";
}

export function rollGear(base, uid, rng = Math.random, defs = equipment, luck = 0) {
  const def = defs[base];
  const rarity = rollRarity(rng, luck);
  const { boost, affixes: count } = RARITIES[rarity];
  const pool = Object.keys(AFFIXES).filter((k) => AFFIXES[k].slots.includes(def.slot));
  const affixes = {};
  for (let i = 0; i < count && pool.length; i++) {
    const key = pool.splice(Math.floor(rng() * pool.length), 1)[0];
    const a = AFFIXES[key];
    const tier = a.scale ? 1 + power(def) / 12 : 1;
    affixes[key] = Math.max(1, Math.round(between(rng, a.min, a.max) * tier * boost * (a.mult ?? 1)));
  }
  return { uid, base, rarity, affixes };
}

// Adds a freshly rolled piece to the state's gear list.
export function addGear(state, base, rng = Math.random, defs = equipment) {
  const seq = (state.gearSeq ?? 0) + 1;
  const inst = rollGear(base, `g${seq}`, rng, defs);
  return { state: { ...state, gear: [...(state.gear ?? []), inst], gearSeq: seq }, inst };
}

export const findGear = (state, uid) => (state.gear ?? []).find((g) => g.uid === uid);

// Combined stats of a plain id or an instance: base item plus stat affixes.
export function statsOf(ref, defs = equipment) {
  const def = defs[baseId(ref)] ?? {};
  const out = Object.fromEntries(STAT_KEYS.map((k) => [k, def[k] ?? 0]));
  if (isInstance(ref)) for (const [k, v] of Object.entries(ref.affixes ?? {})) if (AFFIXES[k]?.kind === "stat") out[k] += v;
  return out;
}

export function effectsOf(ref) {
  const out = {};
  if (isInstance(ref)) for (const [k, v] of Object.entries(ref.affixes ?? {})) if (AFFIXES[k]?.kind === "fx") out[k] = v;
  return out;
}

export const sellValue = (ref, price) => Math.round((price ?? 0) * RARITIES[rarityOf(ref)].sell);

export const affixText = (ref) =>
  Object.entries(isInstance(ref) ? ref.affixes ?? {} : {}).map(([k, v]) => `+${v}${AFFIXES[k].unit ?? ""} ${AFFIXES[k].label}`).join(", ");
