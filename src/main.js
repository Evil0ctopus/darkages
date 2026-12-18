import world from "../data/locations.json";
import skillData from "../data/skills.json";
import recipeData from "../data/recipes.json";
import { startActivity, stopActivity, skillLevel } from "./gather.js";
import { chooseHero, toggleSquad, battleParty, renameMember, recruit, learnSkill, learnPassive, spendParagon } from "./party.js";
import { equip, unequip, setSecondary } from "./equip.js";
import { enchant, reroll } from "./mystic.js";
import { startCraft, stopCraft } from "./craft.js";
import { startTrip, advance, travelProgress, formatDuration } from "./time.js";
import { applyRewards, createBattle } from "./battle.js";
import { FOREST_SLIME, finishWorldEncounter } from "./worldEncounter.js";
import { enterRift, leaveRift, afterRiftBattle, createRiftBattle, riftFloor, riftSeed, riftSupplies, useSupply } from "./rift.js";
import { createBattleUi } from "./battleUi.js";
import { summarizeAway, offlineWindow } from "./away.js";
import { achievementDefs, checkAchievements } from "./achievements.js";
import { canAscend, ascend } from "./prestige.js";
import { buyPerk } from "./perks.js";
import { ensureGoals, claimGoal, unclaimedGoals } from "./goals.js";
import { sell, sellGear, buy, buyTool, goldOf, toolMultiplier } from "./economy.js";
import { availableQuests, canClaim, claim, routeOpen } from "./quests.js";
import { play, isMuted, setMuted, getVolume, setVolume, getChannelVolume, setChannelVolume, setScene, unlock } from "./audio.js";
import { syncPush, clearPush } from "./push.js";
import { arrivedAt, notifyArrival, armArrival, disarmArrival, notifySupported, notifyEnabled, setNotify } from "./notify.js";
import { loadState, saveState, resetState, shareCode, importCode, InvalidCampSaveError, InvalidWorldEncounterSaveError } from "./save.js";
import { refreshGame } from "./update.js";
import { getToken, setToken, cloudUpload, cloudDownload, ConflictError } from "./cloud.js";
import { itemName } from "./items.js";
import { maybeTrigger, eventDef, canChoose, chooseEvent, dismissEvent } from "./events.js";
import { ctx } from "./ui/ctx.js";
import { esc, setHtml } from "./ui/util.js";
import { updateMarker, renderMap, renderLocInfo } from "./ui/world.js";
import { renderHere } from "./ui/here.js";
import { renderParty } from "./ui/party.js";
import { renderBag } from "./ui/bag.js";
import { renderQuests } from "./ui/quests.js";
import { showHeroSelect } from "./ui/heroSelect.js";
import { nextStep } from "./guide.js";
import { forestEntrance, moveInForest, nearbyForestSpots } from "./explore.js";
import { createWorldPreview } from "./ui/worldPreview.js";

const loaded = (() => {
  try {
    return loadState(world.start);
  } catch (error) {
    if (!(error instanceof InvalidCampSaveError) && !(error instanceof InvalidWorldEncounterSaveError)) throw error;
    const alert = document.createElement("div");
    alert.setAttribute("role", "alert");
    alert.className = "toast";
    alert.textContent = error.message;
    document.getElementById("toasts").append(alert);
    document.querySelector("main").inert = true;
    throw error;
  }
})();
const startedAt = Date.now();
const offline = offlineWindow(loaded.lastTick, startedAt);
let state = { ...advance(loaded, offline.credited, { offlineGapMs: 0 }), lastTick: startedAt }; // offline progress at 1x, capped
const awaySummary = summarizeAway(loaded, state, offline.credited - loaded.lastTick, offline.capped);
const $ = (id) => document.getElementById(id);

const speedEl = $("speed");
speedEl.value = String(state.speed);

const battleUi = createBattleUi($("battle"), (finished) => {
  let next = { ...afterRiftBattle(applyRewards(advance(state), finished), finished), battle: null };
  if (finished.worldEncounter) {
    next = finishWorldEncounter(next, finished);
    if (!saveState(next)) {
      toast("Could not save the battle result. Free storage and try Continue again.");
      return false;
    }
  }
  state = next;
  render();
  if (finished.worldEncounter) setTimeout(() => worldPreview.open(), 0);
}, (battle) => {
  state = { ...state, battle };
  persistState();
});
const busy = () => !!state.travel || battleUi.isActive();
const worldPreview = createWorldPreview({
  root: $("world-preview"),
  getPosition: () => state.worldPreview,
  getEnemyReadyAt: () => state.worldEnemyReadyAt ?? 0,
  onEncounter: (returnPosition) => {
    if (busy() || state.event) return false;
    let next = stopActivity(advance(state));
    const interruptedCraft = !!next.craft;
    if (next.craft) {
      const recipe = recipeData.recipes[next.craft.id];
      if (!recipe) {
        toast("Could not stop the current craft safely. Resolve it before entering battle.");
        return false;
      }
      const inventory = { ...next.inventory };
      for (const [item, count] of Object.entries(recipe.inputs)) inventory[item] = (inventory[item] ?? 0) + count;
      next = { ...stopCraft(next), inventory };
    }
    const battle = {
      ...createBattle(battleParty(next), FOREST_SLIME.id),
      worldEncounter: { returnPosition },
    };
    const saved = { ...next, worldPreview: returnPosition, battle };
    if (!saveState(saved)) {
      toast("Could not save the encounter. Free storage before entering battle.");
      return false;
    }
    state = saved;
    battleUi.start(null, null, battle);
    render();
    if (interruptedCraft) toast("Crafting stopped; reserved ingredients were returned.");
    return true;
  },
  getResources: () => state.worldResources,
  getCamp: () => state.campObjects ?? [],
  getInventory: () => state.inventory ?? {},
  onCampUpdate: (campObjects, inventory) => {
    const next = { ...state, campObjects, inventory };
    if (!saveState(next)) {
      toast("Could not save the camp change. Nothing was changed.");
      return false;
    }
    state = next;
    return true;
  },
  getFishingAssist: () => state.worldFishingAssist ?? false,
  getFishingRods: () => ["oak_rod", "ironbark_rod"].filter((id) => (state.tools ?? []).includes(id)),
  getBaitCount: () => state.inventory?.basic_bait ?? 0,
  onConsumeBait: () => {
    if ((state.inventory?.basic_bait ?? 0) < 1) return false;
    const next = { ...state, inventory: { ...state.inventory, basic_bait: state.inventory.basic_bait - 1 } };
    if (!saveState(next)) {
      toast("Could not save bait use. Export your save before fishing.");
      return false;
    }
    state = next;
    return true;
  },
  getFishingSkillLevel: () => skillLevel(state.skills?.fishing ?? 0),
  onPosition: (position) => { state = { ...state, worldPreview: position }; },
  onResourceEvent: (worldResources, reward) => {
    const inventory = { ...(state.inventory ?? {}) };
    const skills = { ...(state.skills ?? {}) };
    for (const [item, qty] of Object.entries(reward?.items ?? {})) {
      inventory[item] = (inventory[item] ?? 0) + qty;
    }
    if (reward) skills[reward.skill] = (skills[reward.skill] ?? 0) + reward.xp;
    state = { ...state, worldResources, ...(reward ? { inventory, skills } : {}) };
    if (!saveState(state)) toast("Could not save the world harvest. Export your save before leaving this preview.");
  },
  onFishingAssist: (enabled) => {
    state = { ...state, worldFishingAssist: enabled };
    if (!saveState(state)) toast("Could not save the fishing assist setting. Export your save before leaving this preview.");
  },
  onCheckpoint: () => {
    if (!saveState(state)) toast("Could not save world position. Use Export to keep your progress.");
  },
  isBlocked: () => busy() || !!state.event,
  onError: (message) => toast(esc(message)),
  onRecover: () => toast("Saved preview position was invalid. Returned to the clearing; your other progress is unchanged."),
});
$("open-world-preview").onclick = () => {
  if (busy() || state.event) return toast("Finish travelling, battle or the current event before opening the world preview.");
  if (!state.party?.length) return toast("Choose your first hero before opening the world preview.");
  worldPreview.open();
};

// ---- UI state ---------------------------------------------------------------------------
const ui = { tab: "world", sub: null, sel: state.location, member: null, recruiting: false, explore: forestEntrance() };
ctx.ui = ui;
ctx.busy = busy;

// ---- World ------------------------------------------------------------------------------
function travel(to) {
  if (!routeOpen(state, to) || busy()) return;
  const duration = world.locations[state.location].routes[to];
  if (!duration) return;
  state = startTrip(advance(state), to, duration);
  ui.explore = forestEntrance();
  ui.sel = to;
  armArrival(state.travel, world.locations[to].name);
}

// ---- Shell ------------------------------------------------------------------------------
const TABS = [["world", "🗺 World"], ["here", "📍 Location"], ["party", "👥 Party"], ["bag", "🎒 Bag"], ["quests", "📜 Quests"], ["settings", "⚙ Settings"]];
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

const HINTS_KEY = "darkages-hints-off";
function renderGuide() {
  const el = $("guide");
  const step = localStorage.getItem(HINTS_KEY) || battleUi.isActive() ? null : nextStep(state);
  el.hidden = !step;
  if (!step) return setHtml(el, "");
  setHtml(el, `<span class="hint-tag">Next</span> ${esc(step.text)} ${step.tab ? `<button data-act="tab" data-tab="${step.tab}">Go ▸</button>` : ""}<button class="hint-off" data-act="hints-off" title="Hide hints (re-enable in Settings)">✕</button>`);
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
  ctx.state = state;
  const inBattle = battleUi.isActive();
  document.body.classList.toggle("in-battle", inBattle);
  const biome = world.locations[state.travel ? state.travel.to : state.location].biome ?? "";
  document.body.dataset.biome = biome;
  setScene({ biome, ...battleUi.sound() });
  $("gold-chip").textContent = `${goldOf(state)}g`;
  const claimable = availableQuests(state).filter((id) => canClaim(state, id)).length + unclaimedGoals(state);
  setHtml($("tabs"), TABS.map(([id, label]) => {
    const text = id === "here" ? `📍 ${esc(world.locations[state.travel ? state.travel.to : state.location].name)}` : id === "quests" && claimable ? `${label} (${claimable}!)` : label;
    return `<button class="tab ${ui.tab === id ? "on" : ""}" role="tab" aria-selected="${ui.tab === id}" data-act="tab" data-tab="${id}">${text}</button>`;
  }).join(""));
  for (const [id, el] of Object.entries(panels)) el.hidden = id !== ui.tab;
  renderStatus();
  renderGuide();
  renderEvent();
  if (inBattle) return;
  switch (ui.tab) {
    case "world":
      setHtml($("map"), renderMap());
      updateMarker();
      setHtml($("locinfo"), renderLocInfo());
      break;
    case "here": {
      const focusedDirection = document.activeElement?.dataset.act === "explore-move" ? document.activeElement.dataset.dir : null;
      setHtml(panels.here, renderHere());
      if (focusedDirection) panels.here.querySelector(`[data-act="explore-move"][data-dir="${focusedDirection}"]`)?.focus();
      break;
    }
    case "party": setHtml(panels.party, renderParty()); break;
    case "bag": {
      ui.bagOpenSkills = new Set([...panels.bag.querySelectorAll("details[data-skill][open]")].map((el) => el.dataset.skill));
      setHtml(panels.bag, renderBag());
      for (const el of panels.bag.querySelectorAll("details[data-skill]")) el.open = ui.bagOpenSkills.has(el.dataset.skill);
      break;
    }
    case "quests": setHtml(panels.quests, renderQuests()); break;
  }
}

// ---- Actions ----------------------------------------------------------------------------
const mutate = (fn) => { state = fn(advance(state)); render(); saveState(state); };
const sub = (f) => (d) => mutate((s) => f(s, d));
const memberId = () => ui.member;

const actions = {
  tab: (d) => { ui.tab = d.tab; },
  "hints-off": () => { localStorage.setItem(HINTS_KEY, "1"); $("hints").checked = false; },
  sub: (d) => { ui.sub = d.sub; },
  select: (d) => { ui.sel = d.id; },
  travel: (d) => travel(d.id),
  gather: sub((s, d) => (s.activity?.id === d.id ? stopActivity(s) : startActivity(s, d.id))),
  "explore-move": (d) => {
    if (ui.tab === "here" && ui.sub === "explore" && state.location === "forest" && !busy()) {
      const next = moveInForest(ui.explore, d.dir);
      if (next !== ui.explore) ui.exploreMovingUntil = Date.now() + 200;
      ui.explore = next;
    }
  },
  "explore-gather": (d) => {
    if (ui.tab !== "here" || ui.sub !== "explore" || state.location !== "forest" || busy() ||
        !nearbyForestSpots(ui.explore).some((spot) => spot.activity === d.id)) return;
    mutate((s) => s.activity?.id === d.id ? stopActivity(s) : startActivity(s, d.id));
  },
  craft: sub((s, d) => (s.craft?.id === d.id ? stopCraft(s) : startCraft(s, d.id))),
  sell: sub((s, d) => sell(s, d.id, d.qty === "all" ? Infinity : Number(d.qty))),
  "sell-gear": sub((s, d) => sellGear(s, d.id)),
  buy: sub((s, d) => buy(s, d.id)),
  tool: sub((s, d) => buyTool(s, d.id)),
  claim: sub((s, d) => claim(s, d.id)),
  fight: (d) => {
    state = stopCraft(stopActivity(advance(state)));
    battleUi.start(battleParty(state), d.id);
  },
  goal: sub((s, d) => claimGoal(s, d.id)),
  perk: sub((s, d) => buyPerk(s, d.id)),
  paragon: sub((s, d) => spendParagon(s, memberId(), d.stat)),
  enchant: sub((s, d) => enchant(s, d.id, d.key)),
  reroll: sub((s, d) => reroll(s, d.id, d.key)),
  "rift-enter": sub((s) => enterRift(s)),
  "rift-supply": sub((s, d) => useSupply(s, d.id)),
  "rift-leave": sub((s) => leaveRift(s)),
  "rift-descend": () => {
    state = stopCraft(stopActivity(advance(state)));
    if (!riftFloor(state)) return;
    battleUi.start(null, null, createRiftBattle(battleParty(state), riftFloor(state), riftSeed(state), riftSupplies(state)));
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

// Interface sounds by action; anything not listed gets a plain click.
const ACTION_SOUNDS = { tab: "tab", sub: "tab", travel: "depart", sell: "coin", "sell-gear": "coin", buy: "coin", tool: "coin", enchant: "craft", reroll: "craft", perk: "levelup", goal: "quest", paragon: "levelup", claim: "quest", recruit: "levelup", ascend: "levelup" };

document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-act]");
  if (!t || t.disabled || !actions[t.dataset.act]) return;
  e.preventDefault();
  play(ACTION_SOUNDS[t.dataset.act] ?? "click");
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

// Keys 1-6 switch tabs unless a field is focused, a modal is open or a battle is running.
document.addEventListener("keydown", (e) => {
  if (!$("world-preview").hidden) return;
  if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
  if (battleUi.isActive() || !$("hero-select").hidden || !$("event-modal").hidden) return;
  const direction = { ArrowUp: "up", w: "up", ArrowDown: "down", s: "down", ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right" }[e.key];
  if (direction && ui.tab === "here" && ui.sub === "explore" && state.location === "forest" && !state.travel) {
    e.preventDefault();
    actions["explore-move"]({ dir: direction });
    render();
    return;
  }
  const tab = TABS[Number(e.key) - 1];
  if (!tab) return;
  ui.tab = tab[0];
  render();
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
const volumeEl = $("volume");
volumeEl.value = getVolume();
volumeEl.onchange = () => { setVolume(volumeEl.value); play("click"); };
for (const ch of ["sfx", "music", "ambience"]) {
  const el = $(`vol-${ch}`);
  el.value = getChannelVolume(ch);
  el.onchange = () => { setChannelVolume(ch, el.value); play("click"); };
}
// Browsers block audio until a user gesture; the first one starts the music and ambience.
for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, unlock, { once: true });
const notifyBtn = $("notify");
const syncNotify = () => { notifyBtn.textContent = notifyEnabled() ? "Alerts: on" : "Alerts: off"; };
notifyBtn.hidden = !notifySupported();
notifyBtn.onclick = async () => {
  await setNotify(!notifyEnabled());
  syncNotify();
  if (!notifyEnabled()) clearPush();
  if (notifyEnabled() && state.travel) armArrival(state.travel, world.locations[state.travel.to].name);
};
syncNotify();
let installPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  $("install").hidden = false;
});
$("install").onclick = async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $("install").hidden = true;
};
const updateUrl = new URL(location.href);
if (updateUrl.searchParams.has("_update")) {
  updateUrl.searchParams.delete("_update");
  history.replaceState(null, "", updateUrl.href);
  $("update-status").textContent = "Game files refreshed. Your save was kept.";
}
$("update-game").onclick = async () => {
  const button = $("update-game");
  button.disabled = true;
  try {
    await refreshGame(() => saveState(state), (message) => { $("update-status").textContent = message; });
  } catch (error) {
    $("update-status").textContent = `Update not completed: ${error.message} Your save has not been deleted.`;
  } finally {
    button.disabled = false;
  }
};
$("export").onclick = async () => {
  const text = await shareCode(state);
  try {
    await navigator.clipboard.writeText(text);
    toast("Share code copied to clipboard.");
  } catch {
    prompt("Copy your share code:", text);
  }
};
$("download").onclick = async () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([await shareCode(state)], { type: "text/plain" }));
  link.download = `darkages-save-${new Date().toISOString().slice(0, 10)}.txt`;
  link.click();
  URL.revokeObjectURL(link.href);
};
$("link").onclick = async () => {
  const url = `${location.origin}${location.pathname}#save=${encodeURIComponent(await shareCode(state))}`;
  try {
    await navigator.clipboard.writeText(url);
    toast("Save link copied. Email it to yourself and open it on any device.");
  } catch {
    prompt("Copy your save link:", url);
  }
};
const EMAIL_KEY = "darkages-email";
$("email").value = localStorage.getItem(EMAIL_KEY) ?? "";
$("email-send").onclick = async () => {
  const to = $("email").value.trim();
  if (!$("email").checkValidity() || !to) return toast("Enter a valid email address.");
  localStorage.setItem(EMAIL_KEY, to);
  const url = `${location.origin}${location.pathname}#save=${encodeURIComponent(await shareCode(state))}`;
  const mailto = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent("My Darkages save")}&body=${encodeURIComponent(`Open this link to continue your game:\n\n${url}`)}`;
  // Mail apps reject very long links; fall back to the clipboard.
  if (mailto.length > 7000) return $("link").click();
  location.href = mailto;
};
async function loadCode(text) {
  const imported = await importCode(text, (s) => !!world.locations[s.location]);
  if (!imported) return toast("That save could not be read.");
  state = { ...imported, lastTick: Date.now() };
  saveState(state);
  location.reload();
}
const linked = new URLSearchParams(location.hash.slice(1)).get("save");
if (linked) {
  history.replaceState(null, "", location.pathname + location.search);
  if (confirm("This link contains a saved game. Replace your current progress with it?")) loadCode(linked);
}
$("hints").checked = !localStorage.getItem(HINTS_KEY);
$("hints").onchange = (e) => {
  if (e.target.checked) localStorage.removeItem(HINTS_KEY);
  else localStorage.setItem(HINTS_KEY, "1");
  render();
};
$("cloud-token").value = getToken();
$("cloud-token").onchange = (e) => setToken(e.target.value);
$("cloud-up").onclick = async () => {
  setToken($("cloud-token").value);
  try {
    await cloudUpload(state);
    toast("Save uploaded to your Gist.");
  } catch (err) {
    if (err instanceof ConflictError && confirm(`${err.message}\n\nOK overwrites the cloud save with this browser's progress. Cancel keeps the cloud save (use Download to load it instead).`)) {
      try {
        await cloudUpload(state, fetch, true);
        return toast("Cloud save overwritten.");
      } catch (e) {
        return toast(esc(e.message));
      }
    }
    toast(esc(err.message));
  }
};
$("cloud-down").onclick = async () => {
  setToken($("cloud-token").value);
  try {
    const imported = await cloudDownload((s) => !!world.locations[s.location]);
    if (!imported) return toast("That cloud save could not be read.");
    if (!confirm("Replace your current progress with the cloud save?")) return;
    state = { ...imported, lastTick: Date.now() };
    saveState(state);
    location.reload();
  } catch (err) {
    toast(esc(err.message));
  }
};
$("import").onclick = () => {
  const text = prompt("Paste a share code or exported save. This replaces your current progress.");
  if (text) loadCode(text);
};
$("import-file").onclick = () => $("import-input").click();
$("import-input").onchange = async (e) => {
  const file = e.target.files[0];
  if (file && confirm("Loading a file replaces your current progress. Continue?")) await loadCode(await file.text());
  e.target.value = "";
};
$("reset").onclick = () => {
  if (!confirm("Delete your save and start over?")) return;
  resetState();
  location.reload();
};

if (!(state.party ?? []).length) showHeroSelect($("hero-select"), (picked, name) => {
  state = chooseHero(advance(state), picked, name);
  render();
  saveState(state);
});

function toast(html) {
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = html;
  $("toasts").append(el);
  setTimeout(() => el.remove(), 4500);
}

function unlockAchievements(s) {
  const r = checkAchievements(s);
  if (r.unlocked.length) play("achievement");
  for (const id of r.unlocked) toast(`🏆 <b>${esc(achievementDefs[id].name)}</b> · +${achievementDefs[id].gold}g`);
  return r.state;
}

const invTotal = (s) => Object.values(s.inventory ?? {}).reduce((a, b) => a + b, 0) + (s.gear ?? []).length;

let saveWarned = false;
function persistState() {
  if (!saveState(state) && !saveWarned) {
    saveWarned = true;
    toast("Could not save — browser storage is full or blocked. Use Export to keep your progress.");
  }
}

function frame() {
  const prev = state;
  state = advance(state);
  state = ensureGoals(maybeTrigger(state));
  state = unlockAchievements(state);
  if (!prev.event && state.event) play("event");
  if (invTotal(state) > invTotal(prev)) play(state.craft ? "craft" : "gather");
  const arrived = arrivedAt(prev, state);
  if (arrived) {
    play("arrive");
    notifyArrival(world.locations[arrived].name);
    disarmArrival();
    ui.sel = arrived;
  }
  syncPush(state);
  render();
  persistState();
}

if (state.battle && !battleUi.resume(state.battle)) state = { ...state, battle: null };
setInterval(frame, 250);
frame();

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: "none" })
    .then(() => navigator.serviceWorker.ready)
    .then(() => state.travel && armArrival(state.travel, world.locations[state.travel.to].name)) // a restarted worker lost its timer
    .catch(() => {});
}
