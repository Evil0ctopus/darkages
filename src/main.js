import world from "../data/locations.json";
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

function renderStatus() {
  const p = travelProgress(state);
  if (!p) {
    statusEl.textContent = `At ${world.locations[state.location].name}. Pick a destination.`;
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
