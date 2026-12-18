import world from "../data/locations.json";
import skillData from "../data/skills.json";
import recipeData from "../data/recipes.json";
import encounterData from "../data/encounters.json";
import questData from "../data/quests.json";
import eco from "../data/economy.json";
import { itemName } from "./items.js";
import { isDone, routeOpen } from "./quests.js";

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
  for (const [id, quest] of Object.entries(questData.quests)) {
    if (!(item in (quest.rewards?.items ?? {}))) continue;
    const completed = isDone(state, id);
    const locked = !completed && !(quest.requires ?? []).every((required) => isDone(state, required));
    sources.push(`Quest reward: ${quest.name}${completed ? " (already completed)" : ""}: ${world.locations[quest.at].name}${locked ? " (quest locked)" : ""}`);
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

export function itemUses(item, state) {
  const uses = recipesUsing(item, state);
  for (const [id, tool] of Object.entries(eco.tools)) {
    const count = tool.materials[item];
    if (!count) continue;
    const discount = Math.round((1 - tool.speed) * 100);
    const owned = (state.tools ?? []).includes(id);
    uses.push(`${tool.name} (${owned ? "owned" : `${discount}% faster ${skillData.skills[tool.skill]}`}): ${owned ? "already owned" : `${count} ${itemName(item)} + ${tool.gold}g at a market`}`);
  }
  for (const [id, quest] of Object.entries(questData.quests)) {
    const delivery = quest.objectives.find((objective) => objective.type === "deliver" && objective.item === item);
    if (!delivery) continue;
    const completed = isDone(state, id);
    const locked = !completed && !(quest.requires ?? []).every((required) => isDone(state, required));
    uses.push(`${completed ? "Completed" : `Deliver ${delivery.qty} ${itemName(item)} for ${quest.name}`}: ${world.locations[quest.at].name}${locked ? " (quest locked)" : ""}`);
  }
  return uses;
}
