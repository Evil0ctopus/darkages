import data from "../data/quests.json";
import world from "../data/locations.json";
import { skillLevel } from "./gather.js";

export const questDefs = data.quests;
export const questsDone = (state) => state.quests?.done ?? [];
export const isDone = (state, id) => questsDone(state).includes(id);
const winsOf = (state, enc) => state.stats?.wins?.[enc] ?? 0;

// Quests whose prerequisites are complete and that are not finished yet.
export function availableQuests(state, defs = questDefs) {
  return Object.keys(defs).filter((id) => !isDone(state, id) && (defs[id].requires ?? []).every((r) => isDone(state, r)));
}

export function objectiveStatus(state, o) {
  switch (o.type) {
    case "deliver": return { have: Math.min(o.qty, state.inventory?.[o.item] ?? 0), need: o.qty };
    case "defeat": return { have: Math.min(o.count, winsOf(state, o.encounter)), need: o.count };
    case "party": return { have: Math.min(o.count, (state.party ?? []).length), need: o.count };
    case "skill": return { have: Math.min(o.level, skillLevel(state.skills?.[o.skill] ?? 0)), need: o.level };
    default: return { have: 0, need: 1 };
  }
}

export function questProgress(state, id, defs = questDefs) {
  return defs[id].objectives.map((o) => ({ o, ...objectiveStatus(state, o) }));
}

export const questComplete = (state, id, defs = questDefs) => questProgress(state, id, defs).every((p) => p.have >= p.need);

export function canClaim(state, id, defs = questDefs) {
  const q = defs[id];
  return !!q && availableQuests(state, defs).includes(id) && !state.travel && state.location === q.at && questComplete(state, id, defs);
}

export function claim(state, id, defs = questDefs) {
  if (!canClaim(state, id, defs)) return state;
  const q = defs[id];
  const inventory = { ...state.inventory };
  for (const o of q.objectives) if (o.type === "deliver") inventory[o.item] -= o.qty;
  for (const [k, n] of Object.entries(q.rewards?.items ?? {})) inventory[k] = (inventory[k] ?? 0) + n;
  return { ...state, inventory, gold: (state.gold ?? 0) + (q.rewards?.gold ?? 0), quests: { ...state.quests, done: [...questsDone(state), id] } };
}

export function recordWin(state, encounterId) {
  const wins = { ...state.stats?.wins };
  wins[encounterId] = (wins[encounterId] ?? 0) + 1;
  return { ...state, stats: { ...state.stats, wins } };
}

export const routeOpen = (state, to, locs = world.locations) => !locs[to]?.requires || isDone(state, locs[to].requires);
