import data from "../data/achievements.json";
import { skillLevel } from "./gather.js";
import { paragonLevel } from "./party.js";
import { perksSpent } from "./perks.js";

export const achievementDefs = data;

const totalWins = (s) => Object.values(s.stats?.wins ?? {}).reduce((a, b) => a + b, 0);
const doneQuests = (s) => s.quests?.done ?? [];

// Returns { have, need } so the UI can show progress.
export function achievementProgress(state, a) {
  switch (a.type) {
    case "wins": return { have: Math.min(a.count, totalWins(state)), need: a.count };
    case "party": return { have: Math.min(a.count, (state.party ?? []).length), need: a.count };
    case "skill": {
      const best = Math.max(0, ...Object.values(state.skills ?? {}).map(skillLevel));
      return { have: Math.min(a.level, best), need: a.level };
    }
    case "gold": return { have: Math.min(a.amount, state.gold ?? 0), need: a.amount };
    case "quests": return { have: Math.min(a.count, doneQuests(state).length), need: a.count };
    case "quest": return { have: doneQuests(state).includes(a.quest) ? 1 : 0, need: 1 };
    case "ascend": return { have: Math.min(a.count, state.ascensions ?? 0), need: a.count };
    case "rift": return { have: Math.min(a.floor, state.riftBest ?? 0), need: a.floor };
    case "paragon": return { have: Math.min(a.level, Math.max(0, ...(state.party ?? []).map(paragonLevel))), need: a.level };
    case "perks": return { have: Math.min(a.ranks, perksSpent(state)), need: a.ranks };
    default: return { have: 0, need: 1 };
  }
}

export const hasAchievement = (state, id) => (state.achievements ?? []).includes(id);

// Unlocks newly earned achievements and pays their gold. Returns the same state object if nothing changed.
export function checkAchievements(state, defs = achievementDefs) {
  const unlocked = Object.keys(defs).filter((id) => {
    if (hasAchievement(state, id)) return false;
    const p = achievementProgress(state, defs[id]);
    return p.have >= p.need;
  });
  if (!unlocked.length) return { state, unlocked };
  const gold = unlocked.reduce((sum, id) => sum + (defs[id].gold ?? 0), 0);
  return { state: { ...state, gold: (state.gold ?? 0) + gold, achievements: [...(state.achievements ?? []), ...unlocked] }, unlocked };
}
