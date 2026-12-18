import world from "../data/locations.json";
import skillData from "../data/skills.json";
import recipeData from "../data/recipes.json";
import encounterData from "../data/encounters.json";
import eco from "../data/economy.json";
import { routeOpen } from "./quests.js";

function locations(state, field, id) {
  return Object.entries(world.locations)
    .filter(([, loc]) => (loc[field] ?? []).includes(id))
    .map(([key, loc]) => `${loc.name}${routeOpen(state, key) ? "" : " (region locked)"}`);
}

export function itemSources(state, item) {
  const sources = [];
  for (const [id, activity] of Object.entries(skillData.activities)) {
    const rare = activity.rare?.item === item;
    if (!(item in activity.yields) && !rare) continue;
    const places = locations(state, "activities", id);
    if (places.length) sources.push(`${activity.name} (${skillData.skills[activity.skill]} Lv ${activity.levelReq}${rare ? `, ${Math.round(activity.rare.chance * 100)}% chance` : ""}): ${places.join(", ")}`);
  }
  for (const [id, recipe] of Object.entries(recipeData.recipes)) {
    if (!(item in recipe.outputs)) continue;
    const places = locations(state, "crafting", id);
    if (places.length) sources.push(`${recipe.name} (${skillData.skills[recipe.skill]} Lv ${recipe.levelReq}): ${places.join(", ")}`);
  }
  for (const [id, encounter] of Object.entries(encounterData)) {
    if (!(item in (encounter.drops ?? {}))) continue;
    const places = locations(state, "encounters", id);
    if (places.length) sources.push(`Defeat ${encounter.name}: ${places.join(", ")}`);
  }
  if (item in eco.buy) {
    const places = eco.shopLocations.map((key) => `${world.locations[key].name}${routeOpen(state, key) ? "" : " (region locked)"}`);
    sources.push(`Buy for ${eco.buy[item]}g: ${places.join(", ")}`);
  }
  return sources;
}

export function recipesUsing(item, state) {
  return Object.entries(recipeData.recipes)
    .filter(([, recipe]) => item in recipe.inputs)
    .flatMap(([id, recipe]) => {
      const places = locations(state, "crafting", id);
      return places.length
        ? [`${recipe.name} (${skillData.skills[recipe.skill]} Lv ${recipe.levelReq}): ${places.join(", ")}`]
        : [];
    });
}
