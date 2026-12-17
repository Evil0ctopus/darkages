import world from "../../data/locations.json";
import skillData from "../../data/skills.json";
import recipeData from "../../data/recipes.json";
import encounterData from "../../data/encounters.json";
import eco from "../../data/economy.json";
import { canDo, skillLevel } from "../gather.js";
import { squadOf, memberLevel } from "../party.js";
import { canCraft } from "../craft.js";
import { routeOpen } from "../quests.js";
import { allPieces, pieceAffixes, enchantCost, rerollCost, canEnchant, canReroll, MAX_ENCHANT } from "../mystic.js";
import { keysOf, riftFloor, riftBest, riftSeed, riftSupplies, riftEncounter, SUPPLIES, canUseSupply, modifierOf, canEnterRift, canDescend, roundLimit } from "../rift.js";
import { formatDuration } from "../time.js";
import { canBuy, canBuyTool, ownsTool, isShopHere, goldOf, toolMultiplier } from "../economy.js";
import { sellValue, RARITIES } from "../loot.js";
import { itemName, statText, gearKind } from "../items.js";
import { ctx } from "./ctx.js";
import { locIcon, esc, owned, nameOf, gold, costChips, plain, reqChip, bar, itemIcon, gearLabel, gearText } from "./util.js";
import { bossBadge, enemyCounts } from "./world.js";
import { renderExplore } from "./explore.js";

export function locationSubs() {
  const { state } = ctx;
  const loc = world.locations[state.location];
  return [
    state.location === "forest" && ["explore", "🌲 Explore"],
    (loc.activities ?? []).length && ["gather", "⛏ Gather"],
    (loc.crafting ?? []).length && ["craft", "🔨 Craft"],
    isShopHere(state) && ["market", "🛒 Market"],
    isShopHere(state) && ["mystic", "🔮 Mystic"],
    (loc.encounters ?? []).length && ["battle", "⚔ Battle"],
  ].filter(Boolean);
}

export function renderGather() {
  const { state } = ctx;
  const loc = world.locations[state.location];
  const bySkill = {};
  for (const id of loc.activities) (bySkill[skillData.activities[id].skill] ??= []).push(id);
  return Object.entries(bySkill).map(([skill, ids]) => {
    const xp = state.skills?.[skill] ?? 0;
    const lv = skillLevel(xp);
    const tool = toolMultiplier(state, skill) < 1 ? ` <span class="chip ok">tool: ${Math.round((1 - toolMultiplier(state, skill)) * 100)}% faster</span>` : "";
    const rows = ids.map((id) => {
      const a = skillData.activities[id];
      const running = state.activity?.id === id;
      const ok = canDo(state, id);
      return `<div class="row ${running ? "active" : ""}"><div class="info"><b>${itemIcon(Object.keys(a.yields)[0])}${esc(a.name)}</b>
        <small>Yields ${esc(plain(a.yields))}${a.rare ? ` · ${Math.round(a.rare.chance * 100)}% ${esc(itemName(a.rare.item))}` : ""} · ${a.xp} XP · ${formatDuration(a.durationMs * toolMultiplier(state, skill))}</small></div>
        ${ok ? "" : reqChip(skill, a.levelReq)}
        <button data-act="gather" data-id="${id}" ${ok ? "" : "disabled"} class="${running ? "stop" : ""}">${running ? "Stop" : "Start"}</button></div>`;
    }).join("");
    return `<div class="group"><h3>${esc(skillData.skills[skill])} <small>Lv ${lv}</small>${tool}</h3>${bar((xp - 50 * (lv - 1) ** 2) / (50 * lv * lv - 50 * (lv - 1) ** 2))}${rows}</div>`;
  }).join("");
}

function ingredientSources(state, item) {
  const places = (field, id) => Object.entries(world.locations)
    .filter(([, loc]) => (loc[field] ?? []).includes(id))
    .map(([key, loc]) => `${loc.name}${routeOpen(state, key) ? "" : " (region locked)"}`);
  const sources = [];
  for (const [id, activity] of Object.entries(skillData.activities)) {
    const rare = activity.rare?.item === item;
    if (!(item in activity.yields) && !rare) continue;
    const locations = places("activities", id);
    if (locations.length) sources.push(`${activity.name} (${skillData.skills[activity.skill]} Lv ${activity.levelReq}${rare ? `, ${Math.round(activity.rare.chance * 100)}% chance` : ""}): ${locations.join(", ")}`);
  }
  for (const [id, recipe] of Object.entries(recipeData.recipes)) {
    if (!(item in recipe.outputs)) continue;
    const locations = places("crafting", id);
    if (locations.length) sources.push(`${recipe.name} (${skillData.skills[recipe.skill]} Lv ${recipe.levelReq}): ${locations.join(", ")}`);
  }
  for (const [id, encounter] of Object.entries(encounterData)) {
    if (!(item in (encounter.drops ?? {}))) continue;
    const locations = places("encounters", id);
    if (locations.length) sources.push(`Defeat ${encounter.name}: ${locations.join(", ")}`);
  }
  if (item in eco.buy) {
    const locations = eco.shopLocations.map((key) => `${world.locations[key].name}${routeOpen(state, key) ? "" : " (region locked)"}`);
    sources.push(`Buy for ${eco.buy[item]}g: ${locations.join(", ")}`);
  }
  return sources;
}

export function renderCraft() {
  const { state } = ctx;
  const loc = world.locations[state.location];
  const bySkill = {};
  const sourceCache = new Map();
  for (const id of loc.crafting) (bySkill[recipeData.recipes[id].skill] ??= []).push(id);
  return Object.entries(bySkill).map(([skill, ids]) => {
    const xp = state.skills?.[skill] ?? 0;
    const lv = skillLevel(xp);
    const rows = ids.map((id) => {
      const r = recipeData.recipes[id];
      const running = state.craft?.id === id;
      const lvOk = lv >= r.levelReq;
      const out = Object.keys(r.outputs).map((k) => `${itemIcon(k)}<b>${esc(itemName(k))}</b>${r.outputs[k] > 1 ? ` ×${r.outputs[k]}` : ""}${statText(k) ? ` <small class="stat">${esc(gearKind(k))} · ${esc(statText(k))}</small>` : ""}`).join(", ");
      const missing = Object.entries(r.inputs)
        .filter(([item, count]) => (state.inventory?.[item] ?? 0) < count)
        .map(([item, count]) => `${count - (state.inventory?.[item] ?? 0)} ${itemName(item)}`);
      const sources = Object.keys(r.inputs).map((item) => {
        if (!sourceCache.has(item)) sourceCache.set(item, ingredientSources(state, item));
        const found = sourceCache.get(item);
        return `<li><b>${esc(itemName(item))}</b>: ${esc(found.length ? found.join("; ") : "No listed gathering, crafting, encounter or market source.")}</li>`;
      }).join("");
      return `<div class="row ${running ? "active" : ""}"><div class="info">${out}
        <div class="chips">${costChips(r.inputs)}</div><small>${formatDuration(r.durationMs)} · ${r.xp} XP</small>
        ${running ? `<p class="note">Materials for this cycle have already been used. Crafting repeats while materials last.</p>` : missing.length ? `<p class="note">Missing: ${esc(missing.join(", "))}.</p>` : ""}
        <details><summary>Where to find ingredients</summary><ul>${sources}</ul><small>Other sources may also exist.</small></details></div>
        ${lvOk ? "" : reqChip(skill, r.levelReq)}
        <button data-act="craft" data-id="${id}" ${running || canCraft(state, id) ? "" : "disabled"} class="${running ? "stop" : ""}">${running ? "Stop" : "Craft"}</button></div>`;
    }).join("");
    return `<div class="group"><h3>${esc(skillData.skills[skill])} <small>Lv ${lv}</small></h3>${bar((xp - 50 * (lv - 1) ** 2) / (50 * lv * lv - 50 * (lv - 1) ** 2))}${rows}</div>`;
  }).join("");
}

export function renderMarket() {
  const { state } = ctx;
  const sellable = Object.entries(state.inventory ?? {}).filter(([k, n]) => n > 0 && eco.sell[k]);
  const rolledRows = (state.gear ?? []).filter((g) => eco.sell[g.base]).map((g) => `<div class="row"><div class="info"><b>${gearLabel(g)}</b> <small>${esc(gearText(g))}</small></div>
      <span class="price">${gold(sellValue(g, eco.sell[g.base]))}</span><button data-act="sell-gear" data-id="${g.uid}">Sell</button></div>`).join("");
  const sellRows = sellable.length || rolledRows ? rolledRows + sellable.map(([k, n]) => `<div class="row"><div class="info"><b>${itemIcon(k)}${esc(itemName(k))}</b> <small>×${n}${statText(k) ? ` · ${esc(statText(k))}` : ""}</small></div>
      <span class="price">${gold(eco.sell[k])} ea</span>
      <button data-act="sell" data-id="${k}" data-qty="1">Sell 1</button>${n > 1 ? `<button data-act="sell" data-id="${k}" data-qty="all">All (${gold(n * eco.sell[k])})</button>` : ""}</div>`).join("")
    : `<p class="note">Nothing to sell yet. Gather or craft something first.</p>`;
  const buyRows = Object.entries(eco.buy).map(([k, p]) => `<div class="row"><div class="info"><b>${itemIcon(k)}${esc(itemName(k))}</b> <small>You own ${owned(k)}</small></div>
      <span class="price">${gold(p)}</span><button data-act="buy" data-id="${k}" ${canBuy(state, k) ? "" : "disabled"}>Buy</button></div>`).join("");
  const toolRows = Object.entries(eco.tools).map(([id, t]) => {
    const has = ownsTool(state, id);
    return `<div class="row ${has ? "active" : ""}"><div class="info"><b>${itemIcon(id)}${esc(t.name)}</b> <small>${Math.round((1 - t.speed) * 100)}% faster ${esc(skillData.skills[t.skill])}</small>
      ${has ? "" : `<div class="chips"><span class="chip ${goldOf(state) >= t.gold ? "ok" : "no"}">${goldOf(state)}/${t.gold}g</span>${costChips(t.materials)}</div>`}</div>
      <button data-act="tool" data-id="${id}" ${has || !canBuyTool(state, id) ? "disabled" : ""}>${has ? "Owned" : "Buy"}</button></div>`;
  }).join("");
  return `<div class="cols"><div class="group"><h3>Sell <small>your goods</small></h3>${sellRows}</div>
    <div><div class="group"><h3>Buy <small>supplies</small></h3>${buyRows}</div><div class="group"><h3>Tools <small>work faster</small></h3>${toolRows}</div></div></div>`;
}

export function renderMystic() {
  const { state } = ctx;
  const pieces = allPieces(state);
  const cost = (c) => `${gold(c.gold)} ${costChips(c.items)}`;
  const rows = pieces.map(({ inst, worn }) => {
    const owner = worn ? state.party.find((m) => m.id === worn) : null;
    const ench = inst.ench ?? 0;
    const affixes = pieceAffixes(inst).map((a) => `<div class="row"><div class="info"><b>+${a.value}${a.unit} ${esc(a.label)}</b></div>
      <button data-act="enchant" data-id="${inst.uid}" data-key="${a.key}" ${canEnchant(state, inst.uid, a.key) ? "" : "disabled"}>Enchant</button>
      <button data-act="reroll" data-id="${inst.uid}" data-key="${a.key}" ${canReroll(state, inst.uid, a.key) ? "" : "disabled"}>Reroll</button></div>`).join("");
    return `<div class="group"><h3>${gearLabel(inst)} <small>${esc(RARITIES[inst.rarity].label)} · enchanted ${ench}/${MAX_ENCHANT}${owner ? ` · worn by ${esc(nameOf(owner))}` : ""}</small></h3>
      ${inst.power ? `<small class="note">${esc(gearText(inst).split(", ").pop())}</small>` : ""}${affixes}
      <small class="note">Enchant: ${ench < MAX_ENCHANT ? cost(enchantCost(inst)) : "maxed"} · Reroll: ${cost(rerollCost(inst))}</small></div>`;
  }).join("");
  return `<p class="note">The Mystic raises an affix by about a quarter (up to ${MAX_ENCHANT} times per piece) or swaps it for a new one. Worn gear works too.</p>${rows || `<p class="note">No gear with affixes yet. Craft magic, rare or legendary pieces.</p>`}`;
}

export function renderRift() {
  const { state } = ctx;
  const floor = riftFloor(state);
  const next = floor || 1;
  const seed = riftSeed(state);
  const active = riftSupplies(state);
  const en = riftEncounter(next, seed, active);
  const mod = modifierOf(floor, seed);
  const warded = en.warded && mod;
  const info = floor
    ? `Floor ${floor}: ${esc(enemyCounts(en.enemies))}${bossBadge(en)} ${warded ? ` <span class="badge" title="${esc(mod.desc)}">${esc(mod.name)}: warded off</span>` : mod ? ` <span class="badge" title="${esc(mod.desc)}">${esc(mod.name)}: ${esc(mod.desc)}</span>` : ""} <small>foes x${en.scale.toFixed(1)} · ${roundLimit(floor)} rounds · ${esc(plain(en.drops))}</small>`
    : `Spend a rift key to open the rift. Each floor makes foes 15% stronger, later floors add modifiers that reshuffle every week, and rotating bosses. Rare materials drop on every floor.`;
  const action = floor
    ? `<button class="fight" data-act="rift-descend" ${canDescend(state) && state.party?.length ? "" : "disabled"}>Fight floor ${floor}</button><button data-act="rift-leave">Leave</button>`
    : `<button class="fight" data-act="rift-enter" ${canEnterRift(state) ? "" : "disabled"}>Enter (1 key)</button>`;
  const supplies = floor ? Object.entries(SUPPLIES).filter(([id]) => (state.inventory?.[id] ?? 0) > 0 || active.includes(id))
    .map(([id, s]) => `<button data-act="rift-supply" data-id="${id}" title="${esc(s.desc)}" ${canUseSupply(state, id) ? "" : "disabled"}>${active.includes(id) ? "Active: " : "Use "}${esc(s.name)} (${state.inventory?.[id] ?? 0})</button>`).join("") : "";
  return `<div class="group"><h3>Rift <small>${keysOf(state)} keys · best floor ${riftBest(state)}</small></h3>
    <div class="row"><div class="info">${info}</div>${action}</div>
    ${supplies ? `<div class="row">${supplies}</div>` : ""}
    <small class="note">Cooked and brewed supplies last until the run ends. Bosses drop rift keys. Losing, fleeing or leaving ends the run.</small></div>`;
}

export function renderBattleList() {
  const { state } = ctx;
  const loc = world.locations[state.location];
  const squad = squadOf(state).map((id) => state.party.find((m) => m.id === id));
  const roster = squad.length
    ? `<div class="note">Your squad: ${squad.map((m) => `${esc(nameOf(m))} Lv ${memberLevel(m)}`).join(", ")}. <a href="#" data-act="tab" data-tab="party">Manage party</a></div>`
    : `<div class="note no">You have no party yet. Recruit someone first.</div>`;
  const rows = loc.encounters.map((e) => {
    const en = encounterData[e];
    const wins = state.stats?.wins?.[e] ?? 0;
    return `<div class="row"><div class="info"><b>${esc(en.name)}</b>${bossBadge(en)} <small>${wins ? `won ${wins}×` : "not yet won"}</small>
      <div>${esc(enemyCounts(en.enemies))}</div><small>Rewards: ${en.xp} XP${en.drops ? `, ${esc(plain(en.drops))}` : ""}</small></div>
      <button class="fight" data-act="fight" data-id="${e}" ${squad.length ? "" : "disabled"}>Fight</button></div>`;
  }).join("");
  return `${roster}${renderRift()}<div class="group">${rows}</div>`;
}

export function renderHere() {
  const { state, ui } = ctx;
  if (state.travel) return `<p class="note">You are on the road to ${esc(world.locations[state.travel.to].name)}. Actions are available once you arrive.</p>`;
  const subs = locationSubs();
  if (!subs.some(([id]) => id === ui.sub)) ui.sub = subs[0]?.[0] ?? null;
  const nav = subs.map(([id, label]) => `<button class="subtab ${id === ui.sub ? "on" : ""}" data-act="sub" data-sub="${id}">${label}</button>`).join("");
  const body = { explore: renderExplore, gather: renderGather, craft: renderCraft, market: renderMarket, mystic: renderMystic, battle: renderBattleList }[ui.sub]?.() ?? "";
  return `<div class="loc-title"><h2>${locIcon(state.location)}${esc(world.locations[state.location].name)}</h2><span class="note">${esc(world.locations[state.location].desc ?? "")}</span></div><div class="subnav">${nav}</div>${body}`;
}
