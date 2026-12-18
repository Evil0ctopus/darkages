import data from "../data/recipes.json";
import equipment from "../data/equipment.json";
import { skillLevel } from "./gather.js";
import { addGear } from "./loot.js";
import { specializationEffects } from "./specializations.js";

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

// Gear outputs are rolled into rolled pieces (state.gear); everything else stacks in the inventory.
export function progressCraft(state, scaledMs, defs = data.recipes, rng = Math.random) {
  const c = state.craft;
  if (!c || !defs[c.id]) return state;
  const r = defs[c.id];
  const effects = specializationEffects(state, r.skill);
  let cur = { ...state, inventory: state.inventory ?? {}, skills: state.skills ?? {} };
  let elapsed = c.elapsed + scaledMs;
  const duration = r.durationMs * (effects.speed ?? 1);
  while (elapsed >= duration) {
    elapsed -= duration;
    cur = { ...cur, inventory: { ...cur.inventory } };
    for (const [k, n] of Object.entries(r.outputs)) {
      const output = n + (effects.yieldBonus ?? 0);
      if (equipment[k]) for (let i = 0; i < output; i++) cur = addGear(cur, k, rng).state;
      else cur.inventory[k] = (cur.inventory[k] ?? 0) + output;
    }
    cur.skills = { ...cur.skills, [r.skill]: (cur.skills[r.skill] ?? 0) + Math.round(r.xp * (effects.xpMultiplier ?? 1)) };
    if (!hasInputs(cur.inventory, r)) return { ...cur, craft: null };
    cur.inventory = consume(cur.inventory, r);
  }
  return { ...cur, craft: { ...c, elapsed } };
}
