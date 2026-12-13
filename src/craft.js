import data from "../data/recipes.json";
import { skillLevel } from "./gather.js";

const hasInputs = (inv, r) => Object.entries(r.inputs).every(([k, n]) => (inv?.[k] ?? 0) >= n);

function consume(inv, r) {
  const out = { ...inv };
  for (const [k, n] of Object.entries(r.inputs)) out[k] -= n;
  return out;
}

export function canCraft(state, id, defs = data.recipes) {
  const r = defs[id];
  return !!r && skillLevel(state.skills?.[r.skill] ?? 0) >= r.levelReq && hasInputs(state.inventory, r);
}

// Inputs are paid at the start of each cycle; crafting repeats until materials run out.
export function startCraft(state, id, defs = data.recipes) {
  if (state.travel || !canCraft(state, id, defs)) return state;
  return { ...state, activity: null, craft: { id, elapsed: 0 }, inventory: consume(state.inventory, defs[id]) };
}

export function stopCraft(state) {
  return { ...state, craft: null };
}

export function progressCraft(state, scaledMs, defs = data.recipes) {
  const c = state.craft;
  if (!c || !defs[c.id]) return state;
  const r = defs[c.id];
  let { inventory = {}, skills = {} } = state;
  let elapsed = c.elapsed + scaledMs;
  while (elapsed >= r.durationMs) {
    elapsed -= r.durationMs;
    inventory = { ...inventory };
    for (const [k, n] of Object.entries(r.outputs)) inventory[k] = (inventory[k] ?? 0) + n;
    skills = { ...skills, [r.skill]: (skills[r.skill] ?? 0) + r.xp };
    if (!hasInputs(inventory, r)) return { ...state, inventory, skills, craft: null };
    inventory = consume(inventory, r);
  }
  return { ...state, inventory, skills, craft: { ...c, elapsed } };
}
