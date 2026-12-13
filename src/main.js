import world from "../data/locations.json";
import skillData from "../data/skills.json";
import recipeData from "../data/recipes.json";
import { startActivity, stopActivity, canDo, skillLevel } from "./gather.js";
import classData from "../data/classes.json";
import { STARTERS, chooseHero, MAX_PARTY, MAX_NAME, squadOf, toggleSquad, battleParty, renameMember, canRecruit, recruit, hasRecruited, isUnlocked, memberLevel, canLearn, learnSkill, isInnate } from "./party.js";
import equipData from "../data/equipment.json";
import { SLOTS, fitsJob, equip, unequip, setSecondary, canSetSecondary } from "./equip.js";
import { startCraft, stopCraft, canCraft } from "./craft.js";
import { startTrip, advance, travelProgress, formatDuration } from "./time.js";
import { applyRewards } from "./battle.js";
import { createBattleUi } from "./battleUi.js";
import encounterData from "../data/encounters.json";
import { summarizeAway } from "./away.js";
import { sell, buy, canBuy, buyTool, canBuyTool, ownsTool, isShopHere, goldOf } from "./economy.js";
import eco from "../data/economy.json";
import { availableQuests, questProgress, canClaim, claim, isDone, questDefs, routeOpen } from "./quests.js";
import { play, isMuted, setMuted } from "./audio.js";
import { arrivedAt, notifyArrival, notifySupported, notifyEnabled, setNotify } from "./notify.js";
import { loadState, saveState, resetState } from "./save.js";

const itemName = (k) => k.replace(/_/g, " ");
const loaded = loadState(world.start);
let state = advance(loaded, Date.now(), { offlineGapMs: 0 }); // offline progress at 1x
const awaySummary = summarizeAway(loaded, state, state.lastTick - loaded.lastTick);
const mapEl = document.getElementById("map");
const statusEl = document.getElementById("status");
const speedEl = document.getElementById("speed");
speedEl.value = String(state.speed);

const battleUi = createBattleUi(document.getElementById("battle"), (finished) => {
  state = { ...applyRewards(advance(state), finished), battle: null };
  renderMap();
  refreshButtons();
}, (battle) => {
  state = { ...state, battle };
});
const busyKey = () => state.location + (state.travel ? "|travel" : "") + (battleUi.isActive() ? "|battle" : "");

function travel(to) {
  if (!routeOpen(state, to)) return;
  const duration = world.locations[state.location].routes[to];
  state = startTrip(advance(state), to, duration);
  renderMap();
  refreshButtons();
}

function renderMap() {
  mapEl.innerHTML = "";
  const here = world.locations[state.location];
  for (const [id, loc] of Object.entries(world.locations)) {
    const b = document.createElement("button");
    b.className = "node" + (id === state.location ? " current" : "");
    b.style.left = loc.x + "%";
    b.style.top = loc.y + "%";
    const dur = here.routes[id];
    const open = routeOpen(state, id);
    b.textContent = !open && dur ? `${loc.name} (locked)` : dur && !state.travel ? `${loc.name} (${formatDuration(dur)})` : loc.name;
    b.disabled = !!state.travel || !dur || !open || battleUi.isActive();
    b.onclick = () => travel(id);
    mapEl.append(b);
  }
}

const activitiesEl = document.getElementById("activities");
const skillsEl = document.getElementById("skills");
const inventoryEl = document.getElementById("inventory");

const craftingEl = document.getElementById("crafting");
const questsEl = document.getElementById("quest-list");
const endingEl = document.getElementById("ending");
const noQuestEl = document.getElementById("no-quests");
const shopEl = document.getElementById("shop");
const shopListEl = document.getElementById("shop-list");
const goldEl = document.getElementById("gold");
const awayEl = document.getElementById("away");
if (awaySummary) {
  const list = (o, f) => Object.entries(o).map(([k, n]) => f(k, n)).join(", ");
  awayEl.innerHTML = `<b>While you were away (${formatDuration(awaySummary.gapMs)}):</b> ` + [
    awaySummary.arrived && `arrived at ${world.locations[awaySummary.arrived].name}`,
    list(awaySummary.items, (k, n) => `${n > 0 ? "+" : ""}${n} ${itemName(k)}`),
    list(awaySummary.xp, (k, n) => `+${n} ${skillData.skills[k]} xp`),
  ].filter(Boolean).join("; ") + `. <button>Dismiss</button>`;
  awayEl.querySelector("button").onclick = () => { awayEl.hidden = true; };
  awayEl.hidden = false;
}
const encountersEl = document.getElementById("encounters");
const costText = (inputs) => Object.entries(inputs).map(([k, n]) => `${n} ${itemName(k)}`).join(", ");

// Buttons are created once per location/travel change and then updated in place,
// so clicks never land on a button that was just replaced.
function syncButtons(container, structureKey, items) {
  if (container.dataset.key !== structureKey) {
    container.dataset.key = structureKey;
    container.innerHTML = "";
    for (const it of items) {
      const b = document.createElement("button");
      b.onclick = it.onClick;
      container.append(b);
    }
  }
  items.forEach((it, i) => {
    const b = container.children[i];
    if (b.textContent !== it.text) b.textContent = it.text;
    if (b.disabled !== it.disabled) b.disabled = it.disabled;
    b.classList.toggle("active", it.active);
  });
}

function renderCrafting() {
  const ids = state.travel || battleUi.isActive() ? [] : world.locations[state.location].crafting ?? [];
  syncButtons(craftingEl, busyKey(), ids.map((id) => {
    const r = recipeData.recipes[id];
    const running = state.craft?.id === id;
    return {
      text: running ? `Stop: ${r.name}` : `${r.name} [${costText(r.inputs)}] (${formatDuration(r.durationMs)})`,
      disabled: !running && !canCraft(state, id),
      active: running,
      onClick: () => {
        state = state.craft?.id === id ? stopCraft(advance(state)) : startCraft(advance(state), id);
        refreshButtons();
      },
    };
  }));
}

function renderActivities() {
  const ids = state.travel || battleUi.isActive() ? [] : world.locations[state.location].activities ?? [];
  syncButtons(activitiesEl, busyKey(), ids.map((id) => {
    const a = skillData.activities[id];
    const running = state.activity?.id === id;
    const ok = canDo(state, id);
    return {
      text: ok ? `${running ? "Stop: " : ""}${a.name} (${formatDuration(a.durationMs)})`
        : `${a.name} (needs ${skillData.skills[a.skill]} ${a.levelReq})`,
      disabled: !ok,
      active: running,
      onClick: () => {
        state = state.activity?.id === id ? stopActivity(advance(state)) : startActivity(advance(state), id);
        refreshButtons();
      },
    };
  }));
}

function renderEncounters() {
  const ids = state.travel || battleUi.isActive() ? [] : world.locations[state.location].encounters ?? [];
  const squad = squadOf(state);
  syncButtons(encountersEl, busyKey(), ids.map((id) => ({
    text: squad.length ? `Fight: ${encounterData[id].name} (${encounterData[id].enemies.length} foes)` : `${encounterData[id].name} (recruit a party first)`,
    disabled: !squad.length,
    active: false,
    onClick: () => {
      state = stopCraft(stopActivity(advance(state)));
      battleUi.start(battleParty(state), id);
      renderMap();
      refreshButtons();
    },
  })));
}

let questsKey = "";
let questRows = [];
function renderQuests() {
  const ids = availableQuests(state);
  const key = ids.join();
  if (key !== questsKey) {
    questsKey = key;
    questsEl.replaceChildren();
    questRows = ids.map((id) => {
      const q = questDefs[id];
      const row = document.createElement("div");
      row.className = "quest";
      row.innerHTML = `<b>${q.name}</b> <small>(turn in at ${world.locations[q.at].name}${q.unlocks ? `; unlocks ${q.unlocks}` : ""})</small><div class="story"></div><ul></ul>`;
      row.querySelector(".story").textContent = q.story;
      const list = row.querySelector("ul");
      const objs = q.objectives.map(() => list.appendChild(document.createElement("li")));
      const btn = row.appendChild(document.createElement("button"));
      btn.textContent = "Turn in";
      btn.onclick = () => {
        state = claim(advance(state), id);
        renderMap();
        refreshButtons();
      };
      questsEl.append(row);
      return { id, objs, btn };
    });
  }
  const ending = isDone(state, "ember_drake") ? questDefs.ember_drake.ending : "";
  if (endingEl.textContent !== ending) endingEl.textContent = ending;
  const intro = ids.length || ending ? "" : "No quests available right now.";
  if (noQuestEl.textContent !== intro) noQuestEl.textContent = intro;
  for (const { id, objs, btn } of questRows) {
    questProgress(state, id).forEach((p, i) => {
      const o = p.o;
      const label = o.type === "deliver" ? `Deliver ${itemName(o.item)}` : o.type === "defeat" ? `Win: ${encounterData[o.encounter].name}`
        : o.type === "party" ? "Recruits in party" : `${skillData.skills[o.skill]} level`;
      const t = `${p.have >= p.need ? "[x]" : "[ ]"} ${label} ${p.have}/${p.need}`;
      if (objs[i].textContent !== t) objs[i].textContent = t;
    });
    const ok = canClaim(state, id);
    if (btn.disabled !== !ok) btn.disabled = !ok;
  }
}

function renderShop() {
  const here = !state.travel && !battleUi.isActive() && isShopHere(state);
  shopEl.hidden = !here;
  if (!here) return;
  const owned = Object.entries(state.inventory ?? {}).filter(([k, n]) => n > 0 && eco.sell[k]);
  const items = [
    ...owned.map(([k, n]) => ({ text: `Sell all ${itemName(k)} x${n} (+${n * eco.sell[k]}g)`, disabled: false, active: false, onClick: () => { state = sell(state, k); refreshButtons(); } })),
    ...Object.entries(eco.buy).map(([k, p]) => ({ text: `Buy ${itemName(k)} (${p}g)`, disabled: !canBuy(state, k), active: false, onClick: () => { state = buy(state, k); refreshButtons(); } })),
    ...Object.entries(eco.tools).map(([id, t]) => ({
      text: ownsTool(state, id) ? `${t.name} (owned)` : `${t.name} [${t.gold}g, ${costText(t.materials)}] ${Math.round((1 - t.speed) * 100)}% faster ${t.skill}`,
      disabled: ownsTool(state, id) || !canBuyTool(state, id), active: ownsTool(state, id),
      onClick: () => { state = buyTool(state, id); refreshButtons(); },
    })),
  ];
  syncButtons(shopListEl, busyKey() + "|" + owned.map(([k]) => k).join(), items);
  const g = `Gold: ${goldOf(state)}`;
  if (goldEl.textContent !== g) goldEl.textContent = g;
}

function refreshButtons() {
  renderQuests();
  renderShop();
  renderActivities();
  renderCrafting();
  renderEncounters();
  renderParty();
}

// Cards are built once and updated in place, like the other buttons.
const partyEl = document.getElementById("party");
const partyCards = classData.map((cls) => {
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML = `<img alt="${cls.name}" src="${import.meta.env.BASE_URL}sprites/${cls.id}_front.png" />
    <div class="name">${cls.name}</div><div class="meta">${cls.role} - ${cls.weapon}</div>
    <div class="cost">Cost: ${costText(cls.cost)}</div><button></button><div class="roster" hidden><input class="nick" maxlength="${MAX_NAME}" placeholder="${cls.name}" aria-label="Name" /><button class="squad"></button></div><div class="gear" hidden></div><div class="learn" hidden></div>`;
  const gearEl = card.querySelector(".gear");
  const rosterEl = card.querySelector(".roster");
  const nickEl = rosterEl.querySelector(".nick");
  const squadBtn = rosterEl.querySelector(".squad");
  nickEl.onchange = () => {
    state = renameMember(state, cls.id, nickEl.value);
    nickEl.value = (state.party.find((m) => m.id === cls.id)?.name) ?? "";
  };
  squadBtn.onclick = () => {
    state = toggleSquad(state, cls.id);
    refreshButtons();
  };
  const learnEl = card.querySelector(".learn");
  const learnBtns = cls.skills.filter((k) => !isInnate(k)).map((k) => {
    const b = document.createElement("button");
    b.onclick = () => {
      state = learnSkill(state, cls.id, k.name);
      refreshButtons();
    };
    return { skill: k, b };
  });
  const jpEl = document.createElement("div");
  jpEl.className = "jp";
  learnEl.append(jpEl, ...learnBtns.map((x) => x.b));
  const selects = {};
  for (const slot of [...SLOTS, "secondary"]) {
    const label = document.createElement("label");
    label.textContent = slot === "secondary" ? "2nd job " : slot + " ";
    const sel = document.createElement("select");
    sel.dataset.slot = slot;
    sel.onchange = () => {
      const v = sel.value;
      if (slot === "secondary") state = setSecondary(state, cls.id, v || null);
      else state = v ? equip(state, cls.id, v) : unequip(state, cls.id, slot);
      refreshButtons();
    };
    label.append(sel);
    gearEl.append(label);
    selects[slot] = { sel, key: null };
  }
  const button = card.querySelector("button");
  button.onclick = () => {
    state = recruit(advance(state), cls.id);
    refreshButtons();
  };
  partyEl.append(card);
  return { cls, card, button, gearEl, selects, learnEl, learnBtns, jpEl, rosterEl, nickEl, squadBtn };
});

function syncGear(member, selects) {
  const locked = battleUi.isActive();
  for (const slot of SLOTS) {
    const cur = member.equip?.[slot] ?? "";
    const owned = Object.keys(equipData).filter((k) => equipData[k].slot === slot && fitsJob(member.id, k) && ((state.inventory?.[k] ?? 0) > 0 || k === cur));
    const opts = [["", "none"], ...owned.map((k) => [k, itemName(k)])];
    setOptions(selects[slot], opts, cur, locked);
  }
  const donors = classData.filter((c) => c.id !== member.id && canSetSecondary(state, member.id, c.id));
  const cur = member.secondary ?? "";
  const opts = [["", "none"], ...donors.map((c) => [c.id, c.name])];
  if (cur && !donors.some((c) => c.id === cur)) opts.push([cur, cur]);
  setOptions(selects.secondary, opts, cur, locked);
}

function setOptions(entry, opts, value, disabled) {
  const key = opts.map((o) => o[0]).join("|");
  if (entry.key !== key) {
    entry.key = key;
    entry.sel.replaceChildren(...opts.map(([v, t]) => Object.assign(document.createElement("option"), { value: v, textContent: t })));
  }
  if (entry.sel.value !== value) entry.sel.value = value;
  if (entry.sel.disabled !== disabled) entry.sel.disabled = disabled;
}

function renderParty() {
  const squad = squadOf(state);
  for (const { cls, card, button, gearEl, selects, learnEl, learnBtns, jpEl, rosterEl, nickEl, squadBtn } of partyCards) {
    const member = (state.party ?? []).find((m) => m.id === cls.id);
    gearEl.hidden = !member;
    rosterEl.hidden = !member;
    if (member) {
      const inSquad = squad.includes(cls.id);
      const label = inSquad ? "In squad (click to bench)" : "Benched (click to add)";
      if (squadBtn.textContent !== label) squadBtn.textContent = label;
      const lock = battleUi.isActive() || (inSquad && squad.length === 1) || (!inSquad && squad.length >= MAX_PARTY);
      if (squadBtn.disabled !== lock) squadBtn.disabled = lock;
      if (nickEl.disabled !== battleUi.isActive()) nickEl.disabled = battleUi.isActive();
      if (document.activeElement !== nickEl && nickEl.value !== (member.name ?? "")) nickEl.value = member.name ?? "";
      card.classList.toggle("benched", !inSquad);
    }
    learnEl.hidden = !member || !learnBtns.length;
    if (member) {
      const jpText = `JP: ${member.jp ?? 0}`;
      if (jpEl.textContent !== jpText) jpEl.textContent = jpText;
      for (const { skill, b } of learnBtns) {
        const known = (member.learned ?? []).includes(skill.name);
        const text = known ? `${skill.name} (learned)` : `Learn ${skill.name} (${skill.jp} JP)`;
        if (b.textContent !== text) b.textContent = text;
        const disabled = known || !canLearn(state, cls.id, skill.name);
        if (b.disabled !== disabled) b.disabled = disabled;
      }
    }
    if (member) syncGear(member, selects);
    card.classList.toggle("recruited", !!member);
    const text = member ? `Recruited (Lv ${memberLevel(member)})`
      : !isUnlocked(state, cls) ? (cls.quest && !isDone(state, cls.quest) ? `Locked: quest "${questDefs[cls.quest].name}"` : `Locked: ${classData.find((c) => c.id === cls.unlock.class).name} Lv ${cls.unlock.level}`)
      : "Recruit";
    if (button.textContent !== text) button.textContent = text;
    const disabled = hasRecruited(state, cls.id) || !canRecruit(state, cls.id);
    if (button.disabled !== disabled) button.disabled = disabled;
  }
}

function renderPanels() {
  skillsEl.textContent = "Skills: " + Object.entries(skillData.skills)
    .map(([id, name]) => `${name} ${skillLevel(state.skills?.[id] ?? 0)} (${state.skills?.[id] ?? 0} xp)`).join(" | ");
  const items = Object.entries(state.inventory ?? {}).filter(([, v]) => v > 0).map(([k, v]) => `${itemName(k)} x${v}`);
  inventoryEl.textContent = `Gold: ${goldOf(state)} | Inventory: ` + (items.join(", ") || "empty");
}

function renderStatus() {
  const p = travelProgress(state);
  if (!p) {
    const act = state.activity && skillData.activities[state.activity.id];
    const cr = state.craft && recipeData.recipes[state.craft.id];
    const cur = act ?? cr;
    const elapsed = (state.activity ?? state.craft)?.elapsed;
    statusEl.innerHTML = `At ${world.locations[state.location].name}. ` + (cur
      ? `${cur.name}...<div class="bar"><div style="width:${(elapsed / cur.durationMs) * 100}%"></div></div>`
      : "Pick a destination, activity or recipe.");
    return;
  }
  statusEl.innerHTML = `Traveling to ${world.locations[state.travel.to].name} - ${formatDuration(p.remainingMs)} left
    <div class="bar"><div style="width:${p.fraction * 100}%"></div></div>`;
}

let wasTraveling = !!state.travel;
function frame() {
  const prev = state;
  state = advance(state);
  const arrived = arrivedAt(prev, state);
  if (arrived) {
    play("arrive");
    notifyArrival(world.locations[arrived].name);
  }
  if (wasTraveling !== !!state.travel) renderMap();
  wasTraveling = !!state.travel;
  renderStatus();
  renderPanels();
  refreshButtons();
  saveState(state);
}

speedEl.onchange = () => {
  state = { ...advance(state), speed: Number(speedEl.value) };
};
const muteEl = document.getElementById("mute");
const syncMute = () => { muteEl.textContent = isMuted() ? "Sound: off" : "Sound: on"; };
muteEl.onclick = () => { setMuted(!isMuted()); syncMute(); play("click"); };
syncMute();
const notifyBtn = document.getElementById("notify");
const syncNotify = () => { notifyBtn.textContent = notifyEnabled() ? "Alerts: on" : "Alerts: off"; };
notifyBtn.hidden = !notifySupported();
notifyBtn.onclick = async () => { await setNotify(!notifyEnabled()); syncNotify(); };
syncNotify();
document.getElementById("reset").onclick = () => {
  resetState();
  location.reload();
};

const heroEl = document.getElementById("hero-select");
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
    b.innerHTML = `<img alt="" src="${import.meta.env.BASE_URL}sprites/${cls.id}_front.png" /><b>${cls.name}</b><span>${cls.role}</span><small>${cls.weapon}</small>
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
    renderMap();
    refreshButtons();
    saveState(state);
  };
  heroEl.hidden = false;
}
if (!(state.party ?? []).length) showHeroSelect();

if (state.battle && !battleUi.resume(state.battle)) state = { ...state, battle: null };
renderMap();
setInterval(frame, 250);
frame();
