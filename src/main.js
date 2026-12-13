import world from "../data/locations.json";
import skillData from "../data/skills.json";
import recipeData from "../data/recipes.json";
import { startActivity, stopActivity, canDo, skillLevel } from "./gather.js";
import { startCraft, stopCraft, canCraft } from "./craft.js";
import { startTrip, advance, travelProgress, formatDuration } from "./time.js";
import { loadState, saveState, resetState } from "./save.js";

let state = advance(loadState(world.start), Date.now(), { offlineGapMs: 0 }); // offline progress at 1x
const mapEl = document.getElementById("map");
const statusEl = document.getElementById("status");
const speedEl = document.getElementById("speed");
speedEl.value = String(state.speed);

function travel(to) {
  const duration = world.locations[state.location].routes[to];
  state = startTrip(advance(state), to, duration);
  renderMap();
  renderActivities();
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
    b.textContent = dur && !state.travel ? `${loc.name} (${formatDuration(dur)})` : loc.name;
    b.disabled = !!state.travel || !dur;
    b.onclick = () => travel(id);
    mapEl.append(b);
  }
}

const activitiesEl = document.getElementById("activities");
const skillsEl = document.getElementById("skills");
const inventoryEl = document.getElementById("inventory");

const craftingEl = document.getElementById("crafting");
const itemName = (k) => k.replace(/_/g, " ");
const costText = (inputs) => Object.entries(inputs).map(([k, n]) => `${n} ${itemName(k)}`).join(", ");

function renderCrafting() {
  craftingEl.innerHTML = "";
  if (state.travel) return;
  for (const id of world.locations[state.location].crafting ?? []) {
    const r = recipeData.recipes[id];
    const running = state.craft?.id === id;
    const b = document.createElement("button");
    b.className = running ? "active" : "";
    const label = `${r.name} [${costText(r.inputs)}] (${formatDuration(r.durationMs)})`;
    b.textContent = running ? `Stop: ${r.name}` : label;
    b.disabled = !running && !canCraft(state, id);
    b.title = skillData.skills[r.skill] + " " + r.levelReq;
    b.onclick = () => {
      state = running ? stopCraft(advance(state)) : startCraft(advance(state), id);
      renderActivities();
      renderCrafting();
    };
    craftingEl.append(b);
  }
}

function renderActivities() {
  activitiesEl.innerHTML = "";
  if (state.travel) return;
  for (const id of world.locations[state.location].activities ?? []) {
    const a = skillData.activities[id];
    const b = document.createElement("button");
    const running = state.activity?.id === id;
    b.className = running ? "active" : "";
    b.textContent = canDo(state, id)
      ? `${running ? "Stop: " : ""}${a.name} (${formatDuration(a.durationMs)})`
      : `${a.name} (needs ${skillData.skills[a.skill]} ${a.levelReq})`;
    b.disabled = !canDo(state, id);
    b.onclick = () => {
      state = running ? stopActivity(advance(state)) : startActivity(advance(state), id);
      renderActivities();
      renderCrafting();
    };
    activitiesEl.append(b);
  }
}

function renderPanels() {
  skillsEl.textContent = "Skills: " + Object.entries(skillData.skills)
    .map(([id, name]) => `${name} ${skillLevel(state.skills?.[id] ?? 0)} (${state.skills?.[id] ?? 0} xp)`).join(" | ");
  const items = Object.entries(state.inventory ?? {}).filter(([, v]) => v > 0).map(([k, v]) => `${itemName(k)} x${v}`);
  inventoryEl.textContent = "Inventory: " + (items.join(", ") || "empty");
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
let lastSig = "";
function frame() {
  state = advance(state);
  if (wasTraveling !== !!state.travel) renderMap();
  wasTraveling = !!state.travel;
  renderStatus();
  renderPanels();
  const sig = [state.location, !!state.travel, state.activity?.id, state.craft?.id, JSON.stringify(state.inventory),
    ...Object.values(state.skills ?? {}).map(skillLevel)].join("|");
  if (sig !== lastSig) { lastSig = sig; renderActivities(); renderCrafting(); }
  saveState(state);
}

speedEl.onchange = () => {
  state = { ...advance(state), speed: Number(speedEl.value) };
};
document.getElementById("reset").onclick = () => {
  resetState();
  location.reload();
};

renderMap();
renderCrafting();
setInterval(frame, 250);
frame();
