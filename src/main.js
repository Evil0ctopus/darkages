import world from "../data/locations.json";
import skillData from "../data/skills.json";
import { startActivity, stopActivity, canDo, skillLevel } from "./gather.js";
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
    };
    activitiesEl.append(b);
  }
}

function renderPanels() {
  skillsEl.textContent = "Skills: " + Object.entries(skillData.skills)
    .map(([id, name]) => `${name} ${skillLevel(state.skills?.[id] ?? 0)} (${state.skills?.[id] ?? 0} xp)`).join(" | ");
  const items = Object.entries(state.inventory ?? {}).map(([k, v]) => `${k.replace(/_/g, " ")} x${v}`);
  inventoryEl.textContent = "Inventory: " + (items.join(", ") || "empty");
}

function renderStatus() {
  const p = travelProgress(state);
  if (!p) {
    const act = state.activity && skillData.activities[state.activity.id];
    statusEl.innerHTML = `At ${world.locations[state.location].name}. ` + (act
      ? `${act.name}...<div class="bar"><div style="width:${(state.activity.elapsed / act.durationMs) * 100}%"></div></div>`
      : "Pick a destination or an activity.");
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
  const sig = [state.location, !!state.travel, state.activity?.id, ...Object.values(state.skills ?? {}).map(skillLevel)].join("|");
  if (sig !== lastSig) { lastSig = sig; renderActivities(); }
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
