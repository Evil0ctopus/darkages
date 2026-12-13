import { newState } from "./save.js";
import { perkValue } from "./perks.js";

export const ASCEND_QUEST = "ember_drake";
export const BONUS_PER_ASCENSION = 0.1;

export const canAscend = (state) => !state.travel && !state.battle && (state.quests?.done ?? []).includes(ASCEND_QUEST);

// Permanent multiplier on battle XP and gold.
export const ascensionBonus = (state) => 1 + BONUS_PER_ASCENSION * (state.ascensions ?? 0);

// New game plus: progress resets, but ascensions, achievements and speed carry over.
export function ascend(state, startLocation, now = Date.now()) {
  if (!canAscend(state)) return state;
  return {
    ...newState(startLocation, now),
    speed: state.speed ?? 1,
    achievements: state.achievements ?? [],
    ascensions: (state.ascensions ?? 0) + 1,
    perks: state.perks ?? {},
    // Counters restart from zero, but claimed goals stay claimed so ascending cannot be used to claim twice.
    ...(state.goals ? { goals: { ...state.goals, base: { daily: {}, weekly: {} } } } : {}),
    ...(perkValue(state.perks, "headstart") ? { gold: perkValue(state.perks, "headstart") } : {}),
  };
}
