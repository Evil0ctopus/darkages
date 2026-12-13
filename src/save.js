const KEY = "darkages-save-v1";

export const SAVE_VERSION = 2;

export function newState(startLocation, now = Date.now()) {
  return { version: SAVE_VERSION, location: startLocation, travel: null, speed: 1, lastTick: now };
}

// Upgrades older saves step by step so new fields always exist.
export function migrate(save) {
  let s = { ...save };
  if ((s.version ?? 1) < 2) s = { ...s, achievements: s.achievements ?? [], ascensions: s.ascensions ?? 0 };
  return { ...s, version: SAVE_VERSION };
}

const isSave = (s) => !!s && typeof s === "object" && typeof s.location === "string" && Number.isFinite(s.lastTick);

export function loadState(startLocation) {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isSave(parsed)) return migrate(parsed);
    }
  } catch {}
  return newState(startLocation);
}

export function saveState(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function resetState() {
  localStorage.removeItem(KEY);
}

export function exportSave(state) {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

// Returns a migrated state, or null if the text is not a valid save.
export function importSave(text, valid = () => true) {
  try {
    const bin = atob(String(text).trim());
    const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
    const parsed = JSON.parse(json);
    return isSave(parsed) && valid(parsed) ? migrate(parsed) : null;
  } catch {
    return null;
  }
}
