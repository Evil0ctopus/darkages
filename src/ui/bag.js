import skillData from "../../data/skills.json";
import eco from "../../data/economy.json";
import { skillLevel } from "../gather.js";
import { goldOf, isShopHere } from "../economy.js";
import { itemName, itemCategory, CATEGORIES, statText, gearKind } from "../items.js";
import { ctx } from "./ctx.js";
import { canChooseSpecialization, SPECIALIZATIONS, SPECIALIZATION_UNLOCK_LEVEL, SPECIALIZATION_RESPEC_COST } from "../specializations.js";
import { RARITIES, rarityOf } from "../loot.js";
import { esc, gold, bar, itemIcon, gearLabel, gearText } from "./util.js";

function specializationPanel(state, skill, level) {
  const definition = SPECIALIZATIONS[skill];
  if (!definition) return "";
  const selected = state.specializations?.[skill];
  const current = definition.options[selected];
  const busy = state.travel || state.activity || state.craft;
  const options = Object.entries(definition.options).map(([id, option]) => {
    const active = selected === id;
    const label = active ? "Selected" : selected ? `Change · ${SPECIALIZATION_RESPEC_COST}g` : "Choose free";
    return `<div class="row"><div class="info"><b>${esc(option.name)}</b><small>${esc(option.description)}</small></div>
      <button class="small" data-act="specialization" data-skill="${skill}" data-id="${id}" ${active || !canChooseSpecialization(state, skill, id) ? "disabled" : ""}>${label}</button></div>`;
  }).join("");
  let note;
  if (level < SPECIALIZATION_UNLOCK_LEVEL) note = `Choose a path at Lv ${SPECIALIZATION_UNLOCK_LEVEL}.`;
  else if (busy) note = "Stop gathering or crafting and finish travel before choosing or changing a path.";
  else if (selected && !isShopHere(state)) note = `Changing paths costs ${SPECIALIZATION_RESPEC_COST}g at a market.`;
  else if (selected && goldOf(state) < SPECIALIZATION_RESPEC_COST) note = `You need ${SPECIALIZATION_RESPEC_COST}g to change paths.`;
  else if (current) note = `Chosen: ${current.name}. Changing paths costs ${SPECIALIZATION_RESPEC_COST}g at a market.`;
  else note = "Choose one path for free. You can change it later at a market.";
  return `<details class="specialization"><summary>${current ? `Specialization: ${esc(current.name)}` : "Skill specialization"}</summary>
    ${current ? `<p class="note">${esc(current.description)}</p>` : ""}
    <p class="note">${esc(note)}</p>${options}</details>`;
}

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
    return `<div class="skill"><b>${esc(name)}</b> <small>Lv ${lv}</small>${bar((xp - 50 * (lv - 1) ** 2) / (50 * lv * lv - 50 * (lv - 1) ** 2))}
      ${specializationPanel(state, id, lv)}</div>`;
  }).join("");
  return `<div class="cols"><div><h2>Inventory</h2><p>Gold: ${gold(goldOf(state))}</p>${sections + rolled || `<p class="note">Your bag is empty. Gather something from the Location tab.</p>`}
    ${tools ? `<div class="group"><h3>Tools</h3><div class="chips">${tools}</div></div>` : ""}
    <p class="note">Equipped gear is shown on each character in the Party tab.</p></div>
    <div><h2>Skills</h2><div class="skills-grid">${skills}</div></div></div>`;
}
