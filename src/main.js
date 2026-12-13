import world from "../data/locations.json";
import skillData from "../data/skills.json";
import recipeData from "../data/recipes.json";
import classData from "../data/classes.json";
import equipData from "../data/equipment.json";
import encounterData from "../data/encounters.json";
import enemyData from "../data/enemies.json";
import eco from "../data/economy.json";
import { startActivity, stopActivity, canDo, skillLevel } from "./gather.js";
import { STARTERS, chooseHero, MAX_PARTY, MAX_NAME, squadOf, toggleSquad, battleParty, renameMember, canRecruit, recruit, hasRecruited, isUnlocked, memberLevel, canLearn, learnSkill, isInnate, knownSkills, classSkills, canLearnPassive, learnPassive, passivesFor } from "./party.js";
import { SLOTS, fitsJob, equip, unequip, setSecondary, canSetSecondary, secondarySkills } from "./equip.js";
import { startCraft, stopCraft, canCraft } from "./craft.js";
import { startTrip, advance, travelProgress, formatDuration } from "./time.js";
import { applyRewards, memberStats } from "./battle.js";
import { createBattleUi } from "./battleUi.js";
import { summarizeAway, offlineWindow } from "./away.js";
import { achievementDefs, achievementProgress, hasAchievement, checkAchievements } from "./achievements.js";
import { canAscend, ascend, ascensionBonus, BONUS_PER_ASCENSION } from "./prestige.js";
import { sell, buy, canBuy, buyTool, canBuyTool, ownsTool, isShopHere, goldOf, toolMultiplier } from "./economy.js";
import { availableQuests, questProgress, canClaim, claim, isDone, questDefs, routeOpen } from "./quests.js";
import { play, isMuted, setMuted } from "./audio.js";
import { arrivedAt, notifyArrival, notifySupported, notifyEnabled, setNotify } from "./notify.js";
import { loadState, saveState, resetState, exportSave, importSave } from "./save.js";
import { itemName, itemCategory, CATEGORIES, statText, gearKind } from "./items.js";
import { maybeTrigger, eventDef, canChoose, chooseEvent, dismissEvent } from "./events.js";

const BASE = import.meta.env.BASE_URL;
const loaded = loadState(world.start);
const startedAt = Date.now();
const offline = offlineWindow(loaded.lastTick, startedAt);
let state = { ...advance(loaded, offline.credited, { offlineGapMs: 0 }), lastTick: startedAt }; // offline progress at 1x, capped
const awaySummary = summarizeAway(loaded, state, offline.credited - loaded.lastTick, offline.capped);
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const sprite = (id, cls = "") => `<img class="${cls}" alt="" src="${BASE}sprites/${id}_front.png" />`;
const clsOf = (id) => classData.find((c) => c.id === id);
const owned = (k) => state.inventory?.[k] ?? 0;
const nameOf = (m) => m.name ?? clsOf(m.id).name;
const gold = (n) => `<span class="gold">${n}g</span>`;

const speedEl = $("speed");
speedEl.value = String(state.speed);

const battleUi = createBattleUi($("battle"), (finished) => {
  state = { ...applyRewards(advance(state), finished), battle: null };
  render();
}, (battle) => {
  state = { ...state, battle };
});
const busy = () => !!state.travel || battleUi.isActive();

// ---- UI state ---------------------------------------------------------------------------
const ui = { tab: "world", sub: null, sel: state.location, member: null, recruiting: false };

// Panels are re-rendered from strings, but only touched when their HTML changes (and never while a field has focus).
function setHtml(el, html) {
  if (el._sig === html) return;
  if (el.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName)) return;
  el._sig = html;
  el.innerHTML = html;
}

const chip = (have, need, label) => `<span class="chip ${have >= need ? "ok" : "no"}">${have}/${need} ${esc(label)}</span>`;
const costChips = (o) => Object.entries(o).map(([k, n]) => chip(owned(k), n, itemName(k))).join("");
const plain = (o) => Object.entries(o).map(([k, n]) => `${n} ${itemName(k)}`).join(", ");
const levelOf = (skill) => skillLevel(state.skills?.[skill] ?? 0);
const reqChip = (skill, lvl) => `<span class="chip ${levelOf(skill) >= lvl ? "ok" : "no"}">${esc(skillData.skills[skill])} Lv ${lvl}</span>`;
const bar = (frac, cls = "") => `<div class="bar ${cls}"><div style="width:${Math.max(0, Math.min(1, frac)) * 100}%"></div></div>`;

// ---- World ------------------------------------------------------------------------------
function travel(to) {
  if (!routeOpen(state, to) || busy()) return;
  const duration = world.locations[state.location].routes[to];
  if (!duration) return;
  state = startTrip(advance(state), to, duration);
  ui.sel = to;
}

// The marker lives outside #map so moving it never replaces the buttons.
function updateMarker() {
  const m = $("marker");
  const p = travelProgress(state);
  m.hidden = !p;
  if (!p) return;
  const a = world.locations[state.location];
  const b = world.locations[state.travel.to];
  m.style.left = `${a.x + (b.x - a.x) * p.fraction}%`;
  m.style.top = `${a.y + (b.y - a.y) * p.fraction}%`;
}

function renderMap() {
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
    const cls = ["node", id === state.location && "current", id === ui.sel && "selected", dur && !routeOpen(state, id) && "locked"].filter(Boolean).join(" ");
    return `<button class="${cls}" style="left:${loc.x}%;top:${loc.y}%" data-act="select" data-id="${id}">${esc(loc.name)}${label}${dur && !routeOpen(state, id) ? " 🔒" : ""}</button>`;
  }).join("");
}

const bossBadge = (en) => (en.boss ? ` <span class="badge boss">Boss${en.firstClearGold ? ` · first win +${en.firstClearGold}g` : ""}</span>` : "");
const enemyCounts = (ids) => {
  const c = {};
  for (const e of ids) c[e] = (c[e] ?? 0) + 1;
  return Object.entries(c).map(([e, n]) => `${n}× ${enemyData[e].name}`).join(", ");
};

function renderLocInfo() {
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
  else go = `<button class="go" data-act="travel" data-id="${id}" ${busy() ? "disabled" : ""}>Travel here (${formatDuration(dur)})</button>`;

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

  return `<div class="loc-head"><div><h2>${esc(loc.name)} ${here ? '<span class="badge">You are here</span>' : ""}</h2><p class="desc">${esc(loc.desc ?? "")}</p></div><div class="loc-go">${go}</div></div>
    <div class="info-grid">${gather}${craft}${market}${fights}${qs}</div>`;
}

// ---- Location actions -------------------------------------------------------------------
function locationSubs() {
  const loc = world.locations[state.location];
  return [
    (loc.activities ?? []).length && ["gather", "⛏ Gather"],
    (loc.crafting ?? []).length && ["craft", "🔨 Craft"],
    isShopHere(state) && ["market", "🛒 Market"],
    (loc.encounters ?? []).length && ["battle", "⚔ Battle"],
  ].filter(Boolean);
}

function renderGather() {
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
      return `<div class="row ${running ? "active" : ""}"><div class="info"><b>${esc(a.name)}</b>
        <small>Yields ${esc(plain(a.yields))}${a.rare ? ` · ${Math.round(a.rare.chance * 100)}% ${esc(itemName(a.rare.item))}` : ""} · ${a.xp} XP · ${formatDuration(a.durationMs * toolMultiplier(state, skill))}</small></div>
        ${ok ? "" : reqChip(skill, a.levelReq)}
        <button data-act="gather" data-id="${id}" ${ok ? "" : "disabled"} class="${running ? "stop" : ""}">${running ? "Stop" : "Start"}</button></div>`;
    }).join("");
    return `<div class="group"><h3>${esc(skillData.skills[skill])} <small>Lv ${lv}</small>${tool}</h3>${bar((xp - 50 * (lv - 1) ** 2) / (50 * lv * lv - 50 * (lv - 1) ** 2))}${rows}</div>`;
  }).join("");
}

function renderCraft() {
  const loc = world.locations[state.location];
  const bySkill = {};
  for (const id of loc.crafting) (bySkill[recipeData.recipes[id].skill] ??= []).push(id);
  return Object.entries(bySkill).map(([skill, ids]) => {
    const xp = state.skills?.[skill] ?? 0;
    const lv = skillLevel(xp);
    const rows = ids.map((id) => {
      const r = recipeData.recipes[id];
      const running = state.craft?.id === id;
      const lvOk = lv >= r.levelReq;
      const out = Object.keys(r.outputs).map((k) => `<b>${esc(itemName(k))}</b>${r.outputs[k] > 1 ? ` ×${r.outputs[k]}` : ""}${statText(k) ? ` <small class="stat">${esc(gearKind(k))} · ${esc(statText(k))}</small>` : ""}`).join(", ");
      return `<div class="row ${running ? "active" : ""}"><div class="info">${out}
        <div class="chips">${costChips(r.inputs)}</div><small>${formatDuration(r.durationMs)} · ${r.xp} XP</small></div>
        ${lvOk ? "" : reqChip(skill, r.levelReq)}
        <button data-act="craft" data-id="${id}" ${running || canCraft(state, id) ? "" : "disabled"} class="${running ? "stop" : ""}">${running ? "Stop" : "Craft"}</button></div>`;
    }).join("");
    return `<div class="group"><h3>${esc(skillData.skills[skill])} <small>Lv ${lv}</small></h3>${bar((xp - 50 * (lv - 1) ** 2) / (50 * lv * lv - 50 * (lv - 1) ** 2))}${rows}</div>`;
  }).join("");
}

function renderMarket() {
  const sellable = Object.entries(state.inventory ?? {}).filter(([k, n]) => n > 0 && eco.sell[k]);
  const sellRows = sellable.length ? sellable.map(([k, n]) => `<div class="row"><div class="info"><b>${esc(itemName(k))}</b> <small>×${n}${statText(k) ? ` · ${esc(statText(k))}` : ""}</small></div>
      <span class="price">${gold(eco.sell[k])} ea</span>
      <button data-act="sell" data-id="${k}" data-qty="1">Sell 1</button>${n > 1 ? `<button data-act="sell" data-id="${k}" data-qty="all">All (${gold(n * eco.sell[k])})</button>` : ""}</div>`).join("")
    : `<p class="note">Nothing to sell yet. Gather or craft something first.</p>`;
  const buyRows = Object.entries(eco.buy).map(([k, p]) => `<div class="row"><div class="info"><b>${esc(itemName(k))}</b> <small>You own ${owned(k)}</small></div>
      <span class="price">${gold(p)}</span><button data-act="buy" data-id="${k}" ${canBuy(state, k) ? "" : "disabled"}>Buy</button></div>`).join("");
  const toolRows = Object.entries(eco.tools).map(([id, t]) => {
    const has = ownsTool(state, id);
    return `<div class="row ${has ? "active" : ""}"><div class="info"><b>${esc(t.name)}</b> <small>${Math.round((1 - t.speed) * 100)}% faster ${esc(skillData.skills[t.skill])}</small>
      ${has ? "" : `<div class="chips"><span class="chip ${goldOf(state) >= t.gold ? "ok" : "no"}">${goldOf(state)}/${t.gold}g</span>${costChips(t.materials)}</div>`}</div>
      <button data-act="tool" data-id="${id}" ${has || !canBuyTool(state, id) ? "disabled" : ""}>${has ? "Owned" : "Buy"}</button></div>`;
  }).join("");
  return `<div class="cols"><div class="group"><h3>Sell <small>your goods</small></h3>${sellRows}</div>
    <div><div class="group"><h3>Buy <small>supplies</small></h3>${buyRows}</div><div class="group"><h3>Tools <small>work faster</small></h3>${toolRows}</div></div></div>`;
}

function renderBattleList() {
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
  return `${roster}<div class="group">${rows}</div>`;
}

function renderHere() {
  if (state.travel) return `<p class="note">You are on the road to ${esc(world.locations[state.travel.to].name)}. Actions are available once you arrive.</p>`;
  const subs = locationSubs();
  if (!subs.some(([id]) => id === ui.sub)) ui.sub = subs[0]?.[0] ?? null;
  const nav = subs.map(([id, label]) => `<button class="subtab ${id === ui.sub ? "on" : ""}" data-act="sub" data-sub="${id}">${label}</button>`).join("");
  const body = { gather: renderGather, craft: renderCraft, market: renderMarket, battle: renderBattleList }[ui.sub]?.() ?? "";
  return `<div class="loc-title"><h2>${esc(world.locations[state.location].name)}</h2><span class="note">${esc(world.locations[state.location].desc ?? "")}</span></div><div class="subnav">${nav}</div>${body}`;
}

// ---- Party ------------------------------------------------------------------------------
const STAT_ROWS = [["hp", "HP"], ["atk", "ATK"], ["def", "DEF"], ["move", "MOVE"], ["spd", "SPD"]];

function skillLine(k) {
  const bits = [k.type, `range ${k.range}`];
  if (k.mult) bits.push(`×${k.mult}`);
  if (k.aoe) bits.push("area");
  if (k.magic) bits.push("magic");
  if (k.status) bits.push(`${k.status.kind.replace("_", " ")} ${k.status.turns}t`);
  return bits.join(" · ");
}

function renderMember(m) {
  const cls = clsOf(m.id);
  const lv = memberLevel(m);
  const lo = 50 * (lv - 1) ** 2;
  const hi = 50 * lv * lv;
  const stats = memberStats(m);
  const squad = squadOf(state);
  const inSquad = squad.includes(m.id);
  const squadLocked = (inSquad && squad.length === 1) || (!inSquad && squad.length >= MAX_PARTY);
  const statRows = STAT_ROWS.map(([k, label]) => `<tr><td>${label}</td><td>${stats.base[k]}</td><td class="${stats.gear[k] ? "plus" : ""}">${stats.gear[k] ? `+${stats.gear[k]}` : "–"}</td><td class="${stats.perks[k] ? "plus" : ""}">${stats.perks[k] ? `+${stats.perks[k]}` : "–"}</td><td><b>${stats.total[k]}</b></td></tr>`).join("");

  const slots = SLOTS.map((slot) => {
    const cur = m.equip?.[slot];
    const options = Object.keys(equipData).filter((k) => equipData[k].slot === slot && fitsJob(m.id, k) && owned(k) > 0 && k !== cur);
    const optHtml = options.length
      ? options.map((k) => `<button class="opt" data-act="equip" data-id="${k}"><b>${esc(itemName(k))}</b> ×${owned(k)}<small>${esc(statText(k))}</small></button>`).join("")
      : `<small class="note">${slot === "weapon" ? `Nothing in your bag fits (${esc(cls.weaponTypes.join("/"))}). Craft one in the Location tab.` : "Nothing in your bag for this slot."}</small>`;
    return `<div class="slot"><div class="slot-name">${slot}</div>
      <div class="equipped ${cur ? "" : "empty"}">${cur ? `<b>${esc(itemName(cur))}</b> <small>${esc(statText(cur))}</small><button class="small" data-act="unequip" data-slot="${slot}">Remove</button>` : "Empty"}</div>
      <div class="opts">${optHtml}</div></div>`;
  }).join("");

  const donors = classData.filter((c) => c.id !== m.id && canSetSecondary(state, m.id, c.id));
  const secOpts = [`<option value="">none</option>`, ...donors.map((c) => `<option value="${c.id}" ${m.secondary === c.id ? "selected" : ""}>${esc(c.name)}</option>`)].join("");
  const lent = secondarySkills(m, state.party);

  const known = new Set(knownSkills(m).map((k) => k.name));
  const branchOf = (k) => k.branch ?? (k.type === "attack" ? (k.status ? "Control" : "Offence") : k.type === "heal" ? "Restoration" : k.type === "buff" ? "Defence" : "Control");
  const skillRow = (k) => {
    const has = known.has(k.name);
    const gate = [k.lv > memberLevel(m) ? `Lv ${k.lv}` : "", k.requires && !known.has(k.requires) ? `needs ${k.requires}` : ""].filter(Boolean).join(", ");
    const action = has ? `<span class="chip ok">${isInnate(k) ? "Innate" : "Learned"}</span>`
      : `<button class="small" data-act="learn" data-name="${esc(k.name)}" ${canLearn(state, m.id, k.name) ? "" : "disabled"}>Learn (${k.jp} JP)</button>`;
    return `<div class="row"><div class="info"><b>${esc(k.name)}</b><small>${esc(skillLine(k))}${gate ? ` · <span class="need">${esc(gate)}</span>` : ""}</small></div>${action}</div>`;
  };
  const all = classSkills(cls);
  const skills = ["Offence", "Defence", "Restoration", "Control"].map((br) => {
    const list = all.filter((k) => branchOf(k) === br);
    return list.length ? `<h4>${br}</h4>${list.map(skillRow).join("")}` : "";
  }).join("");
  const mine = new Set(m.passives ?? []);
  const passiveRow = (p) => {
    const gate = [p.lv > memberLevel(m) ? `Lv ${p.lv}` : "", p.requires && !mine.has(p.requires) ? `needs ${passivesFor(m.id).find((x) => x.id === p.requires)?.name}` : ""].filter(Boolean).join(", ");
    const action = mine.has(p.id) ? `<span class="chip ok">Unlocked</span>`
      : `<button class="small" data-act="learn-passive" data-id="${p.id}" ${canLearnPassive(state, m.id, p.id) ? "" : "disabled"}>Unlock (${p.jp} JP)</button>`;
    return `<div class="row"><div class="info"><b>${esc(p.name)}</b><small>${esc(p.desc)}${gate ? ` · <span class="need">${esc(gate)}</span>` : ""}</small></div>${action}</div>`;
  };
  const passives = ["Offence", "Defence", "Utility", "Job"].map((br) => {
    const list = passivesFor(m.id).filter((p) => p.branch === br);
    return list.length ? `<h4>${br === "Job" ? esc(cls.name) : br}</h4>${list.map(passiveRow).join("")}` : "";
  }).join("");

  return `<div class="member-head">${sprite(m.id, "portrait")}
    <div class="member-main"><label class="rename">Name <input data-change="rename" maxlength="${MAX_NAME}" placeholder="${esc(cls.name)}" value="${esc(m.name ?? "")}" /></label>
      <div><b class="job">${esc(cls.name)}</b> · ${esc(cls.role)} · ${esc(cls.weapon)}</div>
      <div>Level ${lv} <small>(${m.xp ?? 0}/${hi} XP)</small></div>${bar((((m.xp ?? 0) - lo) / (hi - lo)))}
      <div>JP: <b>${m.jp ?? 0}</b></div>
      <button data-act="squad" ${squadLocked ? "disabled" : ""}>${inSquad ? "In squad — move to bench" : "On bench — add to squad"}</button></div></div>
    <div class="cols">
      <div class="group"><h3>Stats</h3><table class="stats"><tr><th></th><th>Base</th><th>Gear</th><th>Perks</th><th>Total</th></tr>${statRows}</table>
        <h3>Second job</h3><select data-change="secondary">${secOpts}</select>
        <small class="note">${lent.length ? `Lends: ${esc(lent.map((k) => k.name).join(", "))}` : "Borrow skills from a job that has reached level 2."}</small></div>
      <div class="group"><h3>Equipment</h3>${slots}</div>
    </div>
    <div class="group"><h3>Skills</h3>${skills}</div>
    <div class="group"><h3>Passive skills</h3><small class="note">Permanent bonuses unlocked with JP. They apply whatever the job is doing.</small>${passives}</div>`;
}

function recruitCards() {
  const rest = classData.filter((c) => !hasRecruited(state, c.id));
  const rank = (c) => (canRecruit(state, c.id) ? 0 : isUnlocked(state, c) ? 1 : 2);
  return [...rest].sort((a, b) => rank(a) - rank(b)).map((c) => {
    let req = "";
    if (!isUnlocked(state, c)) {
      req = c.quest && !isDone(state, c.quest) ? `<span class="chip no">Quest: ${esc(questDefs[c.quest].name)}</span>` : "";
      if (c.unlock && !(state.party ?? []).some((p) => p.id === c.unlock.class && memberLevel(p) >= c.unlock.level)) req += `<span class="chip no">${esc(clsOf(c.unlock.class).name)} Lv ${c.unlock.level}</span>`;
    }
    return `<div class="card ${isUnlocked(state, c) ? "" : "locked"}">${sprite(c.id)}<div class="name">${esc(c.name)}</div><div class="meta">${esc(c.role)} · ${esc(c.weapon)}</div>
      <div class="meta">HP ${c.stats.hp} · ATK ${c.stats.atk} · DEF ${c.stats.def}</div>
      <div class="chips">${req}${costChips(c.cost)}</div>
      <button data-act="recruit" data-id="${c.id}" ${canRecruit(state, c.id) ? "" : "disabled"}>Recruit</button></div>`;
  }).join("");
}

function renderParty() {
  const members = state.party ?? [];
  const squad = squadOf(state);
  if (!ui.recruiting && !members.some((m) => m.id === ui.member)) ui.member = squad[0] ?? members[0]?.id ?? null;
  const roster = members.map((m) => `<button class="roster-item ${!ui.recruiting && m.id === ui.member ? "on" : ""}" data-act="member" data-id="${m.id}">${sprite(m.id)}
    <span><b>${esc(nameOf(m))}</b><small>${esc(clsOf(m.id).name)} · Lv ${memberLevel(m)}</small></span><em>${squad.includes(m.id) ? "SQUAD" : "bench"}</em></button>`).join("");
  const avail = classData.filter((c) => canRecruit(state, c.id)).length;
  const recruitBtn = `<button class="roster-item recruit ${ui.recruiting ? "on" : ""}" data-act="recruit-view"><span><b>＋ Recruit</b><small>${avail ? `${avail} available` : "browse jobs"}</small></span></button>`;
  const member = members.find((m) => m.id === ui.member);
  const main = ui.recruiting || !member ? `<h2>Recruit a job</h2><p class="note">Recruits cost materials. Higher jobs unlock when a base job reaches a level or a quest is done.</p><div class="recruit-grid">${recruitCards()}</div>` : renderMember(member);
  return `<div class="party-layout"><div class="roster"><h3>Party <small>${squad.length}/${MAX_PARTY} in squad</small></h3>${roster}${recruitBtn}</div><div class="member">${main}</div></div>`;
}

// ---- Bag --------------------------------------------------------------------------------
function renderBag() {
  const items = Object.entries(state.inventory ?? {}).filter(([, n]) => n > 0);
  const sections = CATEGORIES.map(([cat, title]) => {
    const rows = items.filter(([k]) => itemCategory(k) === cat).sort(([a], [b]) => a.localeCompare(b));
    if (!rows.length) return "";
    return `<div class="group"><h3>${title}</h3><div class="bag-grid">${rows.map(([k, n]) => `<div class="bag-item"><b>${esc(itemName(k))}</b><span>×${n}</span>
      <small>${statText(k) ? esc(`${gearKind(k)} · ${statText(k)}`) : eco.sell[k] ? `worth ${eco.sell[k]}g` : ""}</small></div>`).join("")}</div></div>`;
  }).join("");
  const tools = (state.tools ?? []).map((id) => `<span class="chip ok">${esc(eco.tools[id].name)}</span>`).join("");
  const skills = Object.entries(skillData.skills).map(([id, name]) => {
    const xp = state.skills?.[id] ?? 0;
    const lv = skillLevel(xp);
    return `<div class="skill"><b>${esc(name)}</b> <small>Lv ${lv}</small>${bar((xp - 50 * (lv - 1) ** 2) / (50 * lv * lv - 50 * (lv - 1) ** 2))}</div>`;
  }).join("");
  return `<div class="cols"><div><h2>Inventory</h2><p>Gold: ${gold(goldOf(state))}</p>${sections || `<p class="note">Your bag is empty. Gather something from the Location tab.</p>`}
    ${tools ? `<div class="group"><h3>Tools</h3><div class="chips">${tools}</div></div>` : ""}
    <p class="note">Equipped gear is shown on each character in the Party tab.</p></div>
    <div><h2>Skills</h2><div class="skills-grid">${skills}</div></div></div>`;
}

// ---- Quests -----------------------------------------------------------------------------
function renderQuests() {
  const ids = availableQuests(state);
  const ending = isDone(state, "ember_drake") ? `<div class="ending">${esc(questDefs.ember_drake.ending)}</div>` : "";
  const rows = ids.map((id) => {
    const q = questDefs[id];
    const objs = questProgress(state, id).map((p) => {
      const o = p.o;
      const label = o.type === "deliver" ? `Deliver ${itemName(o.item)}` : o.type === "defeat" ? `Win: ${encounterData[o.encounter].name}` : o.type === "party" ? "Recruits in party" : `${skillData.skills[o.skill]} level`;
      return `<li class="${p.have >= p.need ? "done" : ""}">${p.have >= p.need ? "✔" : "○"} ${esc(label)} ${p.have}/${p.need}</li>`;
    }).join("");
    const r = q.rewards ?? {};
    const reward = [r.gold && `${r.gold}g`, r.items && plain(r.items), q.unlocks && `unlocks ${q.unlocks}`].filter(Boolean).join(", ");
    return `<div class="quest"><h3>${esc(q.name)}</h3><div class="story">${esc(q.story)}</div><ul>${objs}</ul>
      <div class="note">Turn in at <b>${esc(world.locations[q.at].name)}</b>${reward ? ` · Reward: ${esc(reward)}` : ""}</div>
      <button data-act="claim" data-id="${id}" ${canClaim(state, id) ? "" : "disabled"}>Turn in</button></div>`;
  }).join("");
  const achs = Object.entries(achievementDefs).map(([id, a]) => {
    const p = achievementProgress(state, a);
    const done = hasAchievement(state, id);
    return `<div class="ach ${done ? "done" : ""}"><b>${done ? "🏆" : "○"} ${esc(a.name)}</b><div class="note">${esc(a.desc)}${done ? "" : ` (${p.have}/${p.need})`}</div></div>`;
  }).join("");
  const asc = state.ascensions ?? 0;
  const ascendBox = canAscend(state)
    ? `<div class="ascend-box"><b>Ascend</b> — start a new game with a permanent +${BONUS_PER_ASCENSION * 100}% XP and gold bonus per ascension. Your achievements are kept; everything else resets.
      <div><button class="go" data-act="ascend">Ascend now</button></div></div>`
    : "";
  const bonus = asc ? `<p class="note">Ascensions: ${asc} · battle XP and gold ×${ascensionBonus(state).toFixed(1)}</p>` : "";
  return `<h2>Quests</h2>${ending}${ascendBox}${bonus}${rows || (ending ? "" : `<p class="note">No quests available right now.</p>`)}
    <h2>Achievements</h2><div class="ach-grid">${achs}</div>`;
}

// ---- Shell ------------------------------------------------------------------------------
const TABS = [["world", "🗺 World"], ["here", "📍 Location"], ["party", "👥 Party"], ["bag", "🎒 Bag"], ["quests", "📜 Quests"]];
const panels = Object.fromEntries(TABS.map(([id]) => [id, $("p-" + id)]));

function renderStatus() {
  const p = travelProgress(state);
  if (!p) {
    const act = state.activity && skillData.activities[state.activity.id];
    const cr = state.craft && recipeData.recipes[state.craft.id];
    const cur = act ?? cr;
    const run = state.activity ?? state.craft;
    const full = act && run ? act.durationMs * toolMultiplier(state, act.skill) : cr?.durationMs;
    $("status").innerHTML = `<b>${esc(world.locations[state.location].name)}</b> · ` + (cur
      ? `${esc(cur.name)}…<div class="bar"><div style="width:${Math.min(1, run.elapsed / full) * 100}%"></div></div>`
      : "Idle. Pick a destination, activity or recipe.");
    return;
  }
  $("status").innerHTML = `Travelling to <b>${esc(world.locations[state.travel.to].name)}</b> — ${formatDuration(p.remainingMs)} left
    <div class="bar"><div style="width:${p.fraction * 100}%"></div></div>`;
}

function renderEvent() {
  const el = $("event-modal");
  const ev = state.event;
  el.hidden = !ev || battleUi.isActive();
  if (!ev) return setHtml(el, "");
  const def = eventDef(ev.id);
  if (ev.result) {
    const g = ev.gained;
    const bits = [g.gold ? `${g.gold > 0 ? "+" : ""}${g.gold}g` : "", ...Object.entries(g.items).map(([k, n]) => `+${n} ${itemName(k)}`)].filter(Boolean);
    return setHtml(el, `<div class="event-window"><h2>${esc(def.title)}</h2><p>${esc(ev.result)}</p>
      ${bits.length ? `<p class="gain ${ev.won ? "" : "bad"}">${esc(bits.join(" · "))}</p>` : ""}
      <button class="go" data-act="event-close">Continue</button></div>`);
  }
  setHtml(el, `<div class="event-window"><div class="event-tag">Event · ${esc(world.locations[state.location].name)}</div>
    <h2>${esc(def.title)}</h2><p>${esc(def.text)}</p>
    <div class="event-choices">${def.choices.map((c, i) =>
      `<button data-act="event-choose" data-i="${i}" ${canChoose(state, i) ? "" : "disabled"}>${esc(c.label)}${c.chance != null ? ` <small>(risky)</small>` : ""}</button>`).join("")}</div></div>`);
}

function render() {
  const inBattle = battleUi.isActive();
  document.body.classList.toggle("in-battle", inBattle);
  $("gold-chip").textContent = `${goldOf(state)}g`;
  const claimable = availableQuests(state).filter((id) => canClaim(state, id)).length;
  setHtml($("tabs"), TABS.map(([id, label]) => {
    const text = id === "here" ? `📍 ${esc(world.locations[state.travel ? state.travel.to : state.location].name)}` : id === "quests" && claimable ? `${label} (${claimable}!)` : label;
    return `<button class="tab ${ui.tab === id ? "on" : ""}" data-act="tab" data-tab="${id}">${text}</button>`;
  }).join(""));
  for (const [id, el] of Object.entries(panels)) el.hidden = id !== ui.tab;
  renderStatus();
  renderEvent();
  if (inBattle) return;
  switch (ui.tab) {
    case "world":
      setHtml($("map"), renderMap());
      updateMarker();
      setHtml($("locinfo"), renderLocInfo());
      break;
    case "here": setHtml(panels.here, renderHere()); break;
    case "party": setHtml(panels.party, renderParty()); break;
    case "bag": setHtml(panels.bag, renderBag()); break;
    case "quests": setHtml(panels.quests, renderQuests()); break;
  }
}

// ---- Actions ----------------------------------------------------------------------------
const mutate = (fn) => { state = fn(advance(state)); render(); saveState(state); };
const sub = (f) => (d) => mutate((s) => f(s, d));
const memberId = () => ui.member;

const actions = {
  tab: (d) => { ui.tab = d.tab; },
  sub: (d) => { ui.sub = d.sub; },
  select: (d) => { ui.sel = d.id; },
  travel: (d) => travel(d.id),
  gather: sub((s, d) => (s.activity?.id === d.id ? stopActivity(s) : startActivity(s, d.id))),
  craft: sub((s, d) => (s.craft?.id === d.id ? stopCraft(s) : startCraft(s, d.id))),
  sell: sub((s, d) => sell(s, d.id, d.qty === "all" ? Infinity : Number(d.qty))),
  buy: sub((s, d) => buy(s, d.id)),
  tool: sub((s, d) => buyTool(s, d.id)),
  claim: sub((s, d) => claim(s, d.id)),
  fight: (d) => {
    state = stopCraft(stopActivity(advance(state)));
    battleUi.start(battleParty(state), d.id);
  },
  member: (d) => { ui.member = d.id; ui.recruiting = false; },
  "recruit-view": () => { ui.recruiting = true; },
  recruit: (d) => { state = recruit(advance(state), d.id); ui.member = d.id; ui.recruiting = false; },
  squad: sub((s) => toggleSquad(s, memberId())),
  equip: sub((s, d) => equip(s, memberId(), d.id)),
  unequip: sub((s, d) => unequip(s, memberId(), d.slot)),
  learn: sub((s, d) => learnSkill(s, memberId(), d.name)),
  "learn-passive": sub((s, d) => learnPassive(s, memberId(), d.id)),
  "event-choose": sub((s, d) => chooseEvent(s, Number(d.i))),
  "event-close": sub((s) => dismissEvent(s)),
  ascend: () => {
    if (!canAscend(state) || !confirm("Ascend? Your progress resets, but you keep achievements and gain a permanent bonus.")) return;
    state = unlockAchievements(ascend(advance(state), world.start));
    ui.sel = state.location;
    ui.member = null;
    showHeroSelect();
  },
};

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-act]");
  if (!t || t.disabled || !actions[t.dataset.act]) return;
  e.preventDefault();
  play("click");
  actions[t.dataset.act](t.dataset);
  render();
  saveState(state);
});

document.addEventListener("change", (e) => {
  const t = e.target.closest("[data-change]");
  if (!t) return;
  if (t.dataset.change === "rename") state = renameMember(state, memberId(), t.value);
  if (t.dataset.change === "secondary") state = setSecondary(state, memberId(), t.value || null);
  render();
  saveState(state);
});

// ---- Header / startup -------------------------------------------------------------------
const awayEl = $("away");
if (awaySummary) {
  const list = (o, f) => Object.entries(o).map(([k, n]) => f(k, n)).join(", ");
  awayEl.innerHTML = `<b>While you were away (${formatDuration(awaySummary.gapMs)}):</b> ` + [
    awaySummary.arrived && `arrived at ${esc(world.locations[awaySummary.arrived].name)}`,
    awaySummary.gold && `${awaySummary.gold > 0 ? "+" : ""}${awaySummary.gold}g`,
    awaySummary.crafted && "your craft finished",
    list(awaySummary.items, (k, n) => `${n > 0 ? "+" : ""}${n} ${itemName(k)}`),
    list(awaySummary.xp, (k, n) => `+${n} ${skillData.skills[k]} xp`),
  ].filter(Boolean).join("; ") + `.${awaySummary.capped ? " <em>Progress is credited for 12h at most.</em>" : ""} <button>Dismiss</button>`;
  awayEl.querySelector("button").onclick = () => { awayEl.hidden = true; };
  awayEl.hidden = false;
}

speedEl.onchange = () => {
  state = { ...advance(state), speed: Number(speedEl.value) };
};
const muteEl = $("mute");
const syncMute = () => { muteEl.textContent = isMuted() ? "Sound: off" : "Sound: on"; };
muteEl.onclick = () => { setMuted(!isMuted()); syncMute(); play("click"); };
syncMute();
const notifyBtn = $("notify");
const syncNotify = () => { notifyBtn.textContent = notifyEnabled() ? "Alerts: on" : "Alerts: off"; };
notifyBtn.hidden = !notifySupported();
notifyBtn.onclick = async () => { await setNotify(!notifyEnabled()); syncNotify(); };
syncNotify();
$("export").onclick = async () => {
  const text = exportSave(state);
  try {
    await navigator.clipboard.writeText(text);
    toast("Save copied to clipboard.");
  } catch {
    prompt("Copy your save:", text);
  }
};
$("import").onclick = () => {
  const text = prompt("Paste an exported save. This replaces your current progress.");
  if (!text) return;
  const imported = importSave(text, (s) => !!world.locations[s.location]);
  if (!imported) return toast("That save could not be read.");
  state = { ...imported, lastTick: Date.now() };
  saveState(state);
  location.reload();
};
$("reset").onclick = () => {
  if (!confirm("Delete your save and start over?")) return;
  resetState();
  location.reload();
};

const heroEl = $("hero-select");
function showHeroSelect() {
  let picked = null;
  heroEl.innerHTML = `<div class="hero-window"><h2>Choose your first hero</h2>
    <p>Every legend starts with one. More recruits join later.</p>
    <div class="hero-grid"></div>
    <label class="hero-name">Name <input maxlength="${MAX_NAME}" placeholder="Hero name" /></label>
    <button class="go" disabled>Begin adventure</button></div>`;
  const grid = heroEl.querySelector(".hero-grid");
  const input = heroEl.querySelector("input");
  const go = heroEl.querySelector(".go");
  for (const cls of STARTERS) {
    const b = document.createElement("button");
    b.className = "hero";
    b.innerHTML = `${sprite(cls.id)}<b>${cls.name}</b><span>${cls.role}</span><small>${cls.weapon}</small>
      <small>HP ${cls.stats.hp} · ATK ${cls.stats.atk} · DEF ${cls.stats.def}</small>`;
    b.onclick = () => {
      picked = cls.id;
      for (const x of grid.children) x.classList.toggle("selected", x === b);
      input.placeholder = cls.name;
      go.disabled = false;
      play("click");
    };
    grid.append(b);
  }
  go.onclick = () => {
    state = chooseHero(advance(state), picked, input.value);
    heroEl.hidden = true;
    render();
    saveState(state);
  };
  heroEl.hidden = false;
}
if (!(state.party ?? []).length) showHeroSelect();

function toast(html) {
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = html;
  $("toasts").append(el);
  setTimeout(() => el.remove(), 4500);
}

function unlockAchievements(s) {
  const r = checkAchievements(s);
  for (const id of r.unlocked) toast(`🏆 <b>${esc(achievementDefs[id].name)}</b> · +${achievementDefs[id].gold}g`);
  return r.state;
}

function frame() {
  const prev = state;
  state = advance(state);
  state = maybeTrigger(state);
  state = unlockAchievements(state);
  const arrived = arrivedAt(prev, state);
  if (arrived) {
    play("arrive");
    notifyArrival(world.locations[arrived].name);
    ui.sel = arrived;
  }
  render();
  saveState(state);
}

if (state.battle && !battleUi.resume(state.battle)) state = { ...state, battle: null };
setInterval(frame, 250);
frame();
