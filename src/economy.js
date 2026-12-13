import eco from "../data/economy.json";
import { sellValue, baseId } from "./loot.js";
import { perkValue } from "./perks.js";

export const goldOf = (state) => state.gold ?? 0;
export const isShopHere = (state) => !state.travel && eco.shopLocations.includes(state.location);

export function sell(state, item, qty = Infinity, defs = eco) {
  const have = state.inventory?.[item] ?? 0;
  const n = Math.min(qty, have);
  if (!isShopHere(state) || !defs.sell[item] || n <= 0) return state;
  return { ...state, gold: goldOf(state) + n * defs.sell[item], inventory: { ...state.inventory, [item]: have - n } };
}

export function canBuy(state, item, defs = eco) {
  return isShopHere(state) && !!defs.buy[item] && goldOf(state) >= defs.buy[item];
}

export function buy(state, item, defs = eco) {
  if (!canBuy(state, item, defs)) return state;
  return { ...state, gold: goldOf(state) - defs.buy[item], inventory: { ...state.inventory, [item]: (state.inventory?.[item] ?? 0) + 1 } };
}

export const ownsTool = (state, id) => (state.tools ?? []).includes(id);

export function canBuyTool(state, id, defs = eco) {
  const t = defs.tools[id];
  return !!t && isShopHere(state) && !ownsTool(state, id) && goldOf(state) >= t.gold &&
    Object.entries(t.materials).every(([k, n]) => (state.inventory?.[k] ?? 0) >= n);
}

export function buyTool(state, id, defs = eco) {
  if (!canBuyTool(state, id, defs)) return state;
  const t = defs.tools[id];
  const inventory = { ...state.inventory };
  for (const [k, n] of Object.entries(t.materials)) inventory[k] -= n;
  return { ...state, gold: goldOf(state) - t.gold, inventory, tools: [...(state.tools ?? []), id] };
}

// Best owned tool for the skill sets the duration multiplier (lower is faster); the Gatherer perk stacks on top.
export function toolMultiplier(state, skill, defs = eco) {
  const tool = Math.min(1, ...(state.tools ?? []).map((id) => (defs.tools[id]?.skill === skill ? defs.tools[id].speed : 1)));
  return tool * (1 - perkValue(state.perks, "gatherer"));
}

// Rolled gear sells for its base price scaled by rarity.
export function sellGear(state, uid, defs = eco) {
  const piece = (state.gear ?? []).find((g) => g.uid === uid);
  const price = piece && defs.sell[baseId(piece)];
  if (!isShopHere(state) || !price) return state;
  return { ...state, gold: goldOf(state) + sellValue(piece, price), gear: state.gear.filter((g) => g.uid !== uid) };
}
