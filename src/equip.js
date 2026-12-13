import equipment from "../data/equipment.json";
import classes from "../data/classes.json";
import { memberLevel, knownSkills } from "./party.js";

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
    const e = defs[item];
    if (e) for (const k of Object.keys(total)) total[k] += e[k] ?? 0;
  }
  return total;
}

// Weapons are limited to the job's `weaponTypes`; armor and accessories fit anyone.
export function fitsJob(memberId, itemId, defs = equipment, classDefs = classes) {
  const item = defs[itemId];
  if (!item || item.slot !== "weapon") return !!item;
  return !!classDefs.find((c) => c.id === memberId)?.weaponTypes?.includes(item.type);
}

export function canEquip(state, memberId, itemId, defs = equipment) {
  return findIdx(state, memberId) >= 0 && !!defs[itemId] && fitsJob(memberId, itemId, defs) && (state.inventory?.[itemId] ?? 0) > 0;
}

export function equip(state, memberId, itemId, defs = equipment) {
  if (!canEquip(state, memberId, itemId, defs)) return state;
  const idx = findIdx(state, memberId);
  const slot = defs[itemId].slot;
  const previous = state.party[idx].equip?.[slot];
  const inventory = { ...state.inventory, [itemId]: state.inventory[itemId] - 1 };
  if (previous) inventory[previous] = (inventory[previous] ?? 0) + 1;
  return patch({ ...state, inventory }, idx, { equip: { ...state.party[idx].equip, [slot]: itemId } });
}

export function unequip(state, memberId, slot) {
  const idx = findIdx(state, memberId);
  const item = idx >= 0 && state.party[idx].equip?.[slot];
  if (!item) return state;
  const equipNext = { ...state.party[idx].equip };
  delete equipNext[slot];
  const inventory = { ...state.inventory, [item]: (state.inventory?.[item] ?? 0) + 1 };
  return patch({ ...state, inventory }, idx, { equip: equipNext });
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
