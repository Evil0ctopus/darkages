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
  const ids = state.travel ? [] : world.locations[state.location].crafting ?? [];
  syncButtons(craftingEl, state.location + (state.travel ? "|travel" : ""), ids.map((id) => {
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
  const ids = state.travel ? [] : world.locations[state.location].activities ?? [];
  syncButtons(activitiesEl, state.location + (state.travel ? "|travel" : ""), ids.map((id) => {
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

function refreshButtons() {
  renderActivities();
  renderCrafting();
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
function frame() {
  state = advance(state);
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
document.getElementById("reset").onclick = () => {
  resetState();
  location.reload();
};

renderMap();
setInterval(frame, 250);
frame();
