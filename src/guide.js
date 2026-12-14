import world from "../data/locations.json";
import skillData from "../data/skills.json";
import recipeData from "../data/recipes.json";
import encounterData from "../data/encounters.json";
import { availableQuests, canClaim, questProgress, questDefs } from "./quests.js";
import { itemName } from "./items.js";

const locName = (id) => world.locations[id].name;
const where = (key, id) => Object.entries(world.locations).find(([, l]) => (l[key] ?? []).includes(id))?.[0];

// Where an item can be obtained: a gathering activity, a recipe or a drop, as a short instruction.
function sourceOf(item) {
  const act = Object.entries(skillData.activities).find(([, a]) => item in a.yields);
  if (act && where("activities", act[0])) return { loc: where("activities", act[0]), text: `${act[1].name.toLowerCase()} at ${locName(where("activities", act[0]))}` };
  const rec = Object.entries(recipeData.recipes).find(([, r]) => item in r.outputs);
  if (rec && where("crafting", rec[0])) return { loc: where("crafting", rec[0]), text: `${rec[1].name.toLowerCase()} at ${locName(where("crafting", rec[0]))}` };
  return null;
}

// The single most useful thing to do right now, or null while the player is busy. `tab` says where to click.
export function nextStep(state, defs = questDefs) {
  if (!(state.party ?? []).length) return { text: "Choose your first hero to begin.", tab: null };
  if (state.travel || state.battle || state.event) return null;
  const quest = availableQuests(state, defs)[0];
  if (!quest) return { text: "Story complete. Push deeper: open a Rift, fight bosses again for gear, or spend ascension perks.", tab: "here" };
  const q = defs[quest];
  const away = (loc) => state.location !== loc;
  if (canClaim(state, quest, defs)) return { text: `“${q.name}” is ready: claim it in the Quests tab.`, tab: "quests" };
  const todo = questProgress(state, quest, defs).find((p) => p.have < p.need);
  if (!todo) return { text: away(q.at) ? `Travel to ${locName(q.at)} to hand in “${q.name}”.` : `“${q.name}” is ready: claim it in the Quests tab.`, tab: away(q.at) ? "world" : "quests" };
  const o = todo.o;
  const goal = `Quest “${q.name}”`;
  if (o.type === "deliver") {
    const src = sourceOf(o.item);
    const step = src ? (away(src.loc) ? `travel to ${locName(src.loc)} and ${src.text}` : `${src.text} (Location tab)`) : "find some";
    return { text: `${goal}: collect ${o.qty} ${itemName(o.item)} (${todo.have}/${o.qty}). Try to ${step}.`, tab: src && !away(src.loc) ? "here" : "world" };
  }
  if (o.type === "party") return { text: `${goal}: recruit a companion in the Party tab (${todo.have}/${o.count}). Gold and materials are needed to hire.`, tab: "party" };
  if (o.type === "skill") return { text: `${goal}: raise ${skillData.skills[o.skill]} to level ${o.level} (now ${todo.have}) by gathering or crafting.`, tab: "here" };
  if (o.type === "defeat") {
    const loc = where("encounters", o.encounter);
    const name = encounterData[o.encounter]?.name ?? o.encounter;
    return { text: `${goal}: win “${name}”${loc ? ` at ${locName(loc)}` : ""}. ${loc && away(loc) ? "Travel there first." : "Open the Location tab to fight."}`, tab: loc && away(loc) ? "world" : "here" };
  }
  return null;
}
