import data from "../data/skills.json";
import { toolMultiplier } from "./economy.js";
import { specializationEffects } from "./specializations.js";

export const skillLevel = (xp) => Math.floor(Math.sqrt(xp / 50)) + 1;

export function canDo(state, activityId, defs = data.activities) {
  const a = defs[activityId];
  return !!a && skillLevel(state.skills?.[a.skill] ?? 0) >= a.levelReq;
}

export function startActivity(state, activityId, defs = data.activities) {
  if (state.travel || !canDo(state, activityId, defs)) return state;
  return { ...state, craft: null, activity: { id: activityId, elapsed: 0 } };
}

export function stopActivity(state) {
  return { ...state, activity: null };
}

// Repeats automatically (idle style). scaledMs is already multiplied by game speed.
export function progressActivity(state, scaledMs, defs = data.activities, rng = Math.random) {
  const act = state.activity;
  if (!act || !defs[act.id]) return state;
  const def = defs[act.id];
  const effects = specializationEffects(state, def.skill);
  const duration = def.durationMs * toolMultiplier(state, def.skill) * (effects.speed ?? 1);
  let elapsed = act.elapsed + scaledMs;
  const done = Math.floor(elapsed / duration);
  elapsed -= done * duration;
  if (!done) return { ...state, activity: { ...act, elapsed } };

  const inventory = { ...(state.inventory ?? {}) };
  for (const [item, qty] of Object.entries(def.yields)) inventory[item] = (inventory[item] ?? 0) + (qty + (effects.yieldBonus ?? 0)) * done;
  if (def.rare) {
    let found = 0;
    const chance = Math.min(1, def.rare.chance * (effects.rareMultiplier ?? 1));
    for (let i = 0; i < done; i++) if (rng() < chance) found++;
    if (found) inventory[def.rare.item] = (inventory[def.rare.item] ?? 0) + found;
  }
  const skills = { ...(state.skills ?? {}), [def.skill]: (state.skills?.[def.skill] ?? 0) + def.xp * done };
  return { ...state, inventory, skills, activity: { ...act, elapsed } };
}
