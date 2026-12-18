import data from "../data/specializations.json";
import { isShopHere, goldOf } from "./economy.js";
import { skillLevel } from "./gather.js";

export const SPECIALIZATIONS = data.skills;
export const SPECIALIZATION_UNLOCK_LEVEL = data.unlockLevel;
export const SPECIALIZATION_RESPEC_COST = data.respecCost;

export function specializationEffects(state, skill) {
  const id = state.specializations?.[skill];
  return SPECIALIZATIONS[skill]?.options[id]?.effects ?? {};
}

export function canChooseSpecialization(state, skill, id) {
  const options = SPECIALIZATIONS[skill]?.options;
  if (!options?.[id] || skillLevel(state.skills?.[skill] ?? 0) < SPECIALIZATION_UNLOCK_LEVEL ||
      state.travel || state.activity || state.craft) return false;
  const current = state.specializations?.[skill];
  if (current === id) return false;
  if (!current) return true;
  return isShopHere(state) && goldOf(state) >= SPECIALIZATION_RESPEC_COST;
}

export function chooseSpecialization(state, skill, id) {
  if (!canChooseSpecialization(state, skill, id)) return state;
  const current = state.specializations?.[skill];
  return {
    ...state,
    gold: current ? goldOf(state) - SPECIALIZATION_RESPEC_COST : state.gold,
    specializations: { ...state.specializations, [skill]: id },
  };
}
