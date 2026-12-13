const KEY = "darkages-save-v1";

export function newState(startLocation, now = Date.now()) {
  return { location: startLocation, travel: null, speed: 1, lastTick: now };
}

export function loadState(startLocation) {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return newState(startLocation);
}

export function saveState(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function resetState() {
  localStorage.removeItem(KEY);
}
