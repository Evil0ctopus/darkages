import skillData from "../../data/skills.json";
import eco from "../../data/economy.json";
import { skillLevel } from "../gather.js";
import { goldOf } from "../economy.js";
import { itemName, itemCategory, CATEGORIES, statText, gearKind } from "../items.js";
import { ctx } from "./ctx.js";
import { itemSources, itemUses } from "../itemGuidance.js";
import { RARITIES, rarityOf } from "../loot.js";
import { esc, gold, bar, itemIcon, gearLabel, gearText } from "./util.js";

// ---- Bag --------------------------------------------------------------------------------
export function renderBag() {
  const { state } = ctx;
  const items = Object.entries(state.inventory ?? {}).filter(([, n]) => n > 0);
  const sections = CATEGORIES.map(([cat, title]) => {
    const rows = items.filter(([k]) => itemCategory(k) === cat).sort(([a], [b]) => a.localeCompare(b));
    if (!rows.length) return "";
    return `<div class="group"><h3>${title}</h3><div class="bag-grid">${rows.map(([k, n]) => {
      const sources = itemSources(state, k);
      const uses = itemUses(k, state);
      const guide = `<details><summary>Sources &amp; uses</summary><ul>
        <li><b>Find it:</b> ${esc(sources.join("; ") || "No listed gathering, crafting, encounter or market source. It may come from another game system.")}</li>
        <li><b>Ways to use it:</b> ${esc(uses.join("; ") || "No current recipes, tool upgrades or item-delivery quests use this item.")}</li>
      </ul><small>Other sources may also exist.</small></details>`;
      return `<div class="bag-item"><b>${itemIcon(k)}${esc(itemName(k))}</b><span>×${n}</span>
        <small>${statText(k) ? esc(`${gearKind(k)} · ${statText(k)}`) : eco.sell[k] ? `worth ${eco.sell[k]}g` : ""}</small>${guide}</div>`;
    }).join("")}</div></div>`;
  }).join("");
  const rarityLabel = (g) => RARITIES[rarityOf(g)].label;
  const rolled = (state.gear ?? []).length
    ? `<div class="group"><h3>Crafted gear</h3><div class="bag-grid">${state.gear.map((g) => `<div class="bag-item"><b>${gearLabel(g)}</b><span>${esc(rarityLabel(g))}</span><small>${esc(gearText(g))}</small></div>`).join("")}</div></div>`
    : "";
  const tools = (state.tools ?? []).map((id) => `<span class="chip ok">${itemIcon(id)}${esc(eco.tools[id].name)}</span>`).join("");
  const skills = Object.entries(skillData.skills).map(([id, name]) => {
    const xp = state.skills?.[id] ?? 0;
    const lv = skillLevel(xp);
    return `<div class="skill"><b>${esc(name)}</b> <small>Lv ${lv}</small>${bar((xp - 50 * (lv - 1) ** 2) / (50 * lv * lv - 50 * (lv - 1) ** 2))}</div>`;
  }).join("");
  return `<div class="cols"><div><h2>Inventory</h2><p>Gold: ${gold(goldOf(state))}</p>${sections + rolled || `<p class="note">Your bag is empty. Gather something from the Location tab.</p>`}
    ${tools ? `<div class="group"><h3>Tools</h3><div class="chips">${tools}</div></div>` : ""}
    <p class="note">Equipped gear is shown on each character in the Party tab.</p></div>
    <div><h2>Skills</h2><div class="skills-grid">${skills}</div></div></div>`;
}
