import world from "../../data/locations.json";
import skillData from "../../data/skills.json";
import recipeData from "../../data/recipes.json";
import encounterData from "../../data/encounters.json";
import enemyData from "../../data/enemies.json";
import eco from "../../data/economy.json";
import { travelProgress, formatDuration } from "../time.js";
import { isDone, questDefs, routeOpen } from "../quests.js";
import { itemName } from "../items.js";
import { ctx } from "./ctx.js";
import { esc, plural, plain, reqChip, locIcon } from "./util.js";

export function updateMarker() {
  const { state } = ctx;
  const m = document.getElementById("marker");
  const p = travelProgress(state);
  m.hidden = !p;
  if (!p) return;
  const a = world.locations[state.location];
  const b = world.locations[state.travel.to];
  m.style.left = `${a.x + (b.x - a.x) * p.fraction}%`;
  m.style.top = `${a.y + (b.y - a.y) * p.fraction}%`;
}

export function renderMap() {
  const { state, ui } = ctx;
  const here = world.locations[state.location];
  const seen = new Set();
  const roads = Object.entries(world.locations).flatMap(([a, la]) => Object.keys(la.routes).map((b) => {
    const key = [a, b].sort().join();
    if (seen.has(key)) return "";
    seen.add(key);
    const lb = world.locations[b];
    const on = a === state.location || b === state.location;
    return `<line x1="${la.x}" y1="${la.y}" x2="${lb.x}" y2="${lb.y}" class="${on ? "road on" : "road"}"/>`;
  })).join("");
  const svg = `<svg class="roads" viewBox="0 0 100 100" preserveAspectRatio="none">${roads}</svg>`;
  return svg + Object.entries(world.locations).map(([id, loc]) => {
    const dur = here.routes[id];
    const label = dur && !state.travel && routeOpen(state, id) ? ` (${formatDuration(dur)})` : "";
    const side = loc.x < 25 ? "edge-l" : loc.x > 75 ? "edge-r" : "";
    const cls = ["node", side, id === state.location && "current", id === ui.sel && "selected", dur && !routeOpen(state, id) && "locked"].filter(Boolean).join(" ");
    return `<button class="${cls}" style="left:${loc.x}%;top:${loc.y}%" data-act="select" data-id="${id}" aria-label="${esc(loc.name)}" title="${esc(loc.name)}">${locIcon(id)}<span class="nlabel">${esc(loc.name)}${label}${dur && !routeOpen(state, id) ? " 🔒" : ""}</span></button>`;
  }).join("");
}

export const bossBadge = (en) => (en.boss ? ` <span class="badge boss">Boss${en.firstClearGold ? ` · first win +${en.firstClearGold}g` : ""}</span>` : "");
export const enemyCounts = (ids) => {
  const c = {};
  for (const e of ids) c[e] = (c[e] ?? 0) + 1;
  return Object.entries(c).map(([e, n]) => `${n}× ${enemyData[e].name}`).join(", ");
};

export function renderLocInfo() {
  const { state, ui } = ctx;
  const id = ui.sel;
  const loc = world.locations[id];
  const here = id === state.location && !state.travel;
  const dur = world.locations[state.location].routes[id];
  const open = routeOpen(state, id);
  let go;
  if (state.travel?.to === id) go = `<span class="note">Travelling here…</span>`;
  else if (here) go = `<button data-act="tab" data-tab="here">Open location actions ▸</button>`;
  else if (!dur) go = `<span class="note">No direct road from ${esc(world.locations[state.location].name)}. Go via: ${Object.keys(world.locations[state.location].routes).map((r) => esc(world.locations[r].name)).join(", ")}.</span>`;
  else if (!open) go = `<span class="note no">Locked — complete the quest “${esc(questDefs[loc.requires]?.name ?? loc.requires)}” first.</span>`;
  else go = `<button class="go" data-act="travel" data-id="${id}" ${ctx.busy() ? "disabled" : ""}>Travel here (${formatDuration(dur)})</button>`;

  const acts = (loc.activities ?? []).map((a) => skillData.activities[a]);
  const recipes = (loc.crafting ?? []).map((r) => recipeData.recipes[r]);
  const quests = Object.entries(questDefs).filter(([qid, q]) => q.at === id && !isDone(state, qid));
  const shop = eco.shopLocations.includes(id);
  const block = (icon, title, body) => `<div class="info-block"><h3>${icon} ${title}</h3>${body}</div>`;
  const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;

  const gather = acts.length ? block("⛏", "Gathering", list(acts.map((a) =>
    `<b>${esc(a.name)}</b> → ${esc(plain(a.yields))}${a.rare ? ` <small>(rare: ${esc(itemName(a.rare.item))})</small>` : ""} ${reqChip(a.skill, a.levelReq)}`))) : "";
  const craftOut = recipes.map((r) => `<b>${esc(r.name)}</b> → ${esc(plain(r.outputs))} ${reqChip(r.skill, r.levelReq)}`);
  const craft = recipes.length ? block("🔨", "Crafting", `<details><summary>${plural(recipes.length, "recipe")} available</summary>${list(craftOut)}</details>`) : "";
  const market = block("🛒", "Market", shop
    ? `<p>Buy herbs, logs, ore, fish and potions. Sell anything you gather or craft. Buy tools to work faster.</p>`
    : `<p class="note">No market here. Sell goods at ${eco.shopLocations.map((s) => esc(world.locations[s].name)).join(" or ")}.</p>`);
  const fights = (loc.encounters ?? []).length ? block("⚔", "Battles", list(loc.encounters.map((e) => {
    const en = encounterData[e];
    return `<b>${esc(en.name)}</b>${bossBadge(en)}: ${esc(enemyCounts(en.enemies))}<br><small>Rewards: ${en.xp} XP${en.drops ? `, ${esc(plain(en.drops))}` : ""}</small>`;
  }))) : "";
  const qs = quests.length ? block("📜", "Quests", list(quests.map(([, q]) => `<b>${esc(q.name)}</b>${q.unlocks ? ` <small>(unlocks ${esc(q.unlocks)})</small>` : ""}`))) : "";

  return `<div class="loc-head"><div><h2>${locIcon(id)}${esc(loc.name)} ${here ? '<span class="badge">You are here</span>' : ""}</h2><p class="desc">${esc(loc.desc ?? "")}</p></div><div class="loc-go">${go}</div></div>
    <div class="info-grid">${gather}${craft}${market}${fights}${qs}</div>`;
}
