import world from "../data/locations.json";
import skillData from "../data/skills.json";
import recipeData from "../data/recipes.json";
import encounterData from "../data/encounters.json";
import { itemSources } from "./itemGuidance.js";
import { routeOpen, questDefs } from "./quests.js";
import { itemName } from "./items.js";
import { formatDuration } from "./time.js";
import { skillLevel } from "./gather.js";

function locationNames(state, field, id) {
  return Object.entries(world.locations)
    .filter(([, loc]) => (loc[field] ?? []).includes(id))
    .map(([key, loc]) => `${loc.name}${routeOpen(state, key) ? "" : " (region locked)"}`);
}

function objectiveTip(state, objective, remaining) {
  if (!remaining) return "";
  if (objective.type === "deliver") {
    const sources = itemSources(state, objective.item);
    return `Gather ${remaining} ${itemName(objective.item)}. ${sources.length ? `Sources: ${sources.join("; ")}.` : "No listed sources are available."}`;
  }
  if (objective.type === "defeat") {
    const en = encounterData[objective.encounter];
    const locations = locationNames(state, "encounters", objective.encounter);
    return `Fight ${en.name} from the Battle tab${locations.length ? ` at ${locations.join(", ")}` : ""}.`;
  }
  if (objective.type === "skill") {
    const options = [];
    const level = skillLevel(state.skills?.[objective.skill] ?? 0);
    for (const [id, activity] of Object.entries(skillData.activities)) {
      if (activity.skill !== objective.skill || activity.levelReq > level) continue;
      const places = locationNames(state, "activities", id);
      if (places.length) options.push(`${activity.name} (Lv ${activity.levelReq}): ${places.join(", ")}`);
    }
    for (const [id, recipe] of Object.entries(recipeData.recipes)) {
      if (recipe.skill !== objective.skill || recipe.levelReq > level) continue;
      const places = locationNames(state, "crafting", id);
      if (places.length) options.push(`${recipe.name} (Lv ${recipe.levelReq}): ${places.join(", ")}`);
    }
    return `Train ${skillData.skills[objective.skill]} to level ${objective.level}${options.length ? ` with: ${options.join("; ")}` : ""}.`;
  }
  if (objective.type === "party") {
    return `Add ${remaining} more ${remaining === 1 ? "hero" : "heroes"} in Party → Recruit.`;
  }
  return "";
}

function bestRoute(state, destination) {
  const start = state.travel?.to ?? state.location;
  if (start === destination) return { text: `${world.locations[destination].name}${state.travel ? " (arrive first)" : " (you are here)"}` };
  const pending = [{ id: start, time: 0, path: [start] }];
  const best = new Map([[start, 0]]);
  while (pending.length) {
    pending.sort((a, b) => a.time - b.time);
    const current = pending.shift();
    if (current.id === destination) {
      return {
        text: `${current.path.map((id) => world.locations[id].name).join(" → ")} (${formatDuration(current.time)} total)${state.travel ? `; arrive at ${world.locations[start].name} first` : ""}`,
      };
    }
    for (const [next, duration] of Object.entries(world.locations[current.id].routes ?? {})) {
      if (!routeOpen(state, next)) continue;
      const time = current.time + duration;
      if (time >= (best.get(next) ?? Infinity)) continue;
      best.set(next, time);
      pending.push({ id: next, time, path: [...current.path, next] });
    }
  }
  const unlock = world.locations[destination].requires;
  return {
    text: unlock
      ? `Complete “${questDefs[unlock]?.name ?? unlock}” to open ${world.locations[destination].name}.`
      : `No open route to ${world.locations[destination].name} from here.`,
  };
}

export function questObjectiveTip(state, objective, remaining) {
  return objectiveTip(state, objective, remaining);
}

export function questTurnInRoute(state, destination) {
  return bestRoute(state, destination).text;
}
