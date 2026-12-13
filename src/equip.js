import equipment from "../data/equipment.json";
import classes from "../data/classes.json";
import { memberLevel, knownSkills } from "./party.js";
import { setBonuses } from "./sets.js";
import { baseId, statsOf, effectsOf, findGear } from "./loot.js";

export const SLOTS = ["weapon", "armor", "accessory"];
export const SECONDARY_LEVEL = 2;

const findIdx = (state, id) => (state.party ?? []).findIndex((m) => m.id === id);
const patch = (state, idx, change) => ({
  ...state,
  party: state.party.map((m, i) => (i === idx ? { ...m, ...change } : m)),
});

export function gearBonus(member, defs = equipment) {
  const total = { atk: 0, def: 0, hp: 0, spd: 0, move: 0 };
  for (const item of Object.values(member.equip ?? {})) {
    const e = statsOf(item, defs);
    for (const k of Object.keys(total)) total[k] += e[k];
  }
  const set = setBonuses(member).stats;
  for (const k of Object.keys(total)) total[k] += set[k];
  return total;
}

// Battle effects (crit, lifesteal, thorns, venom, legendary powers) summed over equipped rolled gear and set bonuses.
export function gearEffects(member) {
  const total = {};
  for (const item of Object.values(member.equip ?? {})) for (const [k, v] of Object.entries(effectsOf(item))) total[k] = (total[k] ?? 0) + v;
  for (const [k, v] of Object.entries(setBonuses(member).fx)) total[k] = (total[k] ?? 0) + v;
  return total;
}

// Weapons are limited to the job's `weaponTypes`; armor and accessories fit anyone.
export function fitsJob(memberId, itemId, defs = equipment, classDefs = classes) {
  const item = defs[itemId];
  if (!item || item.slot !== "weapon") return !!item;
  return !!classDefs.find((c) => c.id === memberId)?.weaponTypes?.includes(item.type);
}

// `ref` is a plain item id (counted in the bag) or the uid of a rolled piece in state.gear.
const refBase = (state, ref) => baseId(findGear(state, ref) ?? ref);

export function canEquip(state, memberId, ref, defs = equipment) {
  const inst = findGear(state, ref);
  const base = refBase(state, ref);
  return findIdx(state, memberId) >= 0 && !!defs[base] && fitsJob(memberId, base, defs) && (!!inst || (state.inventory?.[ref] ?? 0) > 0);
}

// Returns a piece to the bag: rolled pieces go back to state.gear, plain ids to the inventory.
function stash(state, item) {
  if (item && typeof item === "object") return { ...state, gear: [...(state.gear ?? []), item] };
  return { ...state, inventory: { ...state.inventory, [item]: (state.inventory?.[item] ?? 0) + 1 } };
}

export function equip(state, memberId, ref, defs = equipment) {
  if (!canEquip(state, memberId, ref, defs)) return state;
  const idx = findIdx(state, memberId);
  const inst = findGear(state, ref);
  const slot = defs[refBase(state, ref)].slot;
  const previous = state.party[idx].equip?.[slot];
  let next = inst
    ? { ...state, gear: state.gear.filter((g) => g.uid !== ref) }
    : { ...state, inventory: { ...state.inventory, [ref]: state.inventory[ref] - 1 } };
  if (previous) next = stash(next, previous);
  return patch(next, idx, { equip: { ...state.party[idx].equip, [slot]: inst ?? ref } });
}

export function unequip(state, memberId, slot) {
  const idx = findIdx(state, memberId);
  const item = idx >= 0 && state.party[idx].equip?.[slot];
  if (!item) return state;
  const equipNext = { ...state.party[idx].equip };
  delete equipNext[slot];
  return patch(stash(state, item), idx, { equip: equipNext });
}

// A secondary job lends its skills to a member once that job's own member has reached SECONDARY_LEVEL.
export function canSetSecondary(state, memberId, classId) {
  if (classId === null) return findIdx(state, memberId) >= 0;
  const donor = (state.party ?? []).find((m) => m.id === classId);
  return findIdx(state, memberId) >= 0 && classId !== memberId && !!donor && memberLevel(donor) >= SECONDARY_LEVEL;
}

export function setSecondary(state, memberId, classId) {
  if (!canSetSecondary(state, memberId, classId)) return state;
  return patch(state, findIdx(state, memberId), { secondary: classId });
}

// Lends the donor job's innate skills plus whatever its member has learned.
export function secondarySkills(member, party = [], defs = classes) {
  const donor = member.secondary && party.find((m) => m.id === member.secondary);
  return donor ? knownSkills(donor, defs) : [];
}
