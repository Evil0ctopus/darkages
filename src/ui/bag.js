import skillData from "../../data/skills.json";
import recipeData from "../../data/recipes.json";
import world from "../../data/locations.json";
import eco from "../../data/economy.json";
import { skillLevel } from "../gather.js";
import { goldOf } from "../economy.js";
import { itemName, itemCategory, CATEGORIES, statText, gearKind } from "../items.js";
import { ctx } from "./ctx.js";
import { RARITIES, rarityOf } from "../loot.js";
import { routeOpen } from "../quests.js";
import { esc, gold, bar, itemIcon, gearLabel, gearText } from "./util.js";

// ---- Bag --------------------------------------------------------------------------------
export function renderBag() {
  const { state } = ctx;
  const items = Object.entries(state.inventory ?? {}).filter(([, n]) => n > 0);
  const sections = CATEGORIES.map(([cat, title]) => {
    const rows = items.filter(([k]) => itemCategory(k) === cat).sort(([a], [b]) => a.localeCompare(b));
    if (!rows.length) return "";
    return `<div class="group"><h3>${title}</h3><div class="bag-grid">${rows.map(([k, n]) => `<div class="bag-item"><b>${itemIcon(k)}${esc(itemName(k))}</b><span>×${n}</span>
      <small>${statText(k) ? esc(`${gearKind(k)} · ${statText(k)}`) : eco.sell[k] ? `worth ${eco.sell[k]}g` : ""}</small></div>`).join("")}</div></div>`;
  }).join("");
  const rarityLabel = (g) => RARITIES[rarityOf(g)].label;
  const rolled = (state.gear ?? []).length
    ? `<div class="group"><h3>Crafted gear</h3><div class="bag-grid">${state.gear.map((g) => `<div class="bag-item"><b>${gearLabel(g)}</b><span>${esc(rarityLabel(g))}</span><small>${esc(gearText(g))}</small></div>`).join("")}</div></div>`
    : "";
  const tools = (state.tools ?? []).map((id) => `<span class="chip ok">${itemIcon(id)}${esc(eco.tools[id].name)}</span>`).join("");
  const skills = Object.entries(skillData.skills).map(([id, name]) => {
    const xp = state.skills?.[id] ?? 0;
    const lv = skillLevel(xp);
    const floor = 50 * (lv - 1) ** 2;
    const nextXp = 50 * lv * lv;
    const entries = [
      ...Object.entries(skillData.activities).map(([key, entry]) => ({ ...entry, key, locationKey: "activities", output: entry.yields })),
      ...Object.entries(recipeData.recipes).map(([key, entry]) => ({ ...entry, key, locationKey: "crafting", output: entry.outputs })),
    ].filter((entry) => entry.skill === id)
      .sort((a, b) => a.levelReq - b.levelReq || a.name.localeCompare(b.name));
    const nextLevel = entries.find((entry) => entry.levelReq > lv)?.levelReq;
    const next = entries.filter((entry) => entry.levelReq === nextLevel);
    const unlock = next.length
      ? `Next unlock at Lv ${nextLevel}: ${next.map((entry) => entry.name).join(", ")}.`
      : "All current skill-level unlocks reached.";
    const options = entries.map((entry) => {
      const locations = Object.entries(world.locations)
        .filter(([, loc]) => (loc[entry.locationKey] ?? []).includes(entry.key))
        .map(([key, loc]) => `${loc.name}${routeOpen(state, key) ? "" : " (region locked)"}`);
      const output = Object.entries(entry.output).map(([item, count]) => `${count} ${itemName(item)}`).join(", ");
      return `<li><b>${esc(entry.name)}</b> · Lv ${entry.levelReq}${entry.levelReq > lv ? " (skill locked)" : ""}
        <br><small>${entry.locationKey === "crafting" ? "Recipe" : "Activity"} → ${esc(output)}.
        ${entry.locationKey === "crafting" ? "Ingredients and location access also required. " : ""}
        Where: ${esc(locations.join(", ") || "Not available in a current region")}.</small></li>`;
    }).join("");
    return `<div class="skill"><b>${esc(name)}</b> <small>Lv ${lv}</small>${bar((xp - floor) / (nextXp - floor))}
      <p class="note">${xp} total XP · ${nextXp - xp} XP to Lv ${lv + 1}</p>
      <p class="note">${esc(unlock)}</p>
      <details data-skill="${esc(id)}"><summary>Activities and recipes (${entries.length})</summary><ul>${options}</ul></details></div>`;
  }).join("");
  return `<div class="cols"><div><h2>Inventory</h2><p>Gold: ${gold(goldOf(state))}</p>${sections + rolled || `<p class="note">Your bag is empty. Gather something from the Location tab.</p>`}
    ${tools ? `<div class="group"><h3>Tools</h3><div class="chips">${tools}</div></div>` : ""}
    <p class="note">Equipped gear is shown on each character in the Party tab.</p></div>
    <div><h2>Skills</h2><div class="skills-grid">${skills}</div></div></div>`;
}
