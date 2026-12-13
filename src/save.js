const KEY = "darkages-save-v1";
export const BACKUP_KEY = "darkages-save-corrupt-backup";

export const SAVE_VERSION = 4;

export function newState(startLocation, now = Date.now()) {
  return { version: SAVE_VERSION, location: startLocation, travel: null, speed: 1, lastTick: now };
}

// Upgrades older saves step by step so new fields always exist.
export function migrate(save) {
  let s = { ...save };
  if ((s.version ?? 1) < 2) s = { ...s, achievements: s.achievements ?? [], ascensions: s.ascensions ?? 0 };
  if ((s.version ?? 1) < 3) s = { ...s, gear: s.gear ?? [], gearSeq: s.gearSeq ?? 0 };
  if ((s.version ?? 1) < 4) s = { ...s, rift: s.rift ?? null, riftBest: s.riftBest ?? 0 };
  return { ...s, version: SAVE_VERSION };
}

const isSave = (s) => !!s && typeof s === "object" && typeof s.location === "string" && Number.isFinite(s.lastTick);

// A save that cannot be parsed is kept under a backup key instead of being silently overwritten.
export function loadState(startLocation) {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isSave(parsed)) return migrate(parsed);
    }
  } catch {}
  if (raw) {
    try { localStorage.setItem(BACKUP_KEY, raw); } catch {}
  }
  return newState(startLocation);
}

// Returns false when storage is full or unavailable so the caller can warn the player.
export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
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
