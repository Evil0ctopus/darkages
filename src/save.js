import { previewSpawn, previewPosition, validPreviewResources } from "./worldPreview.js";
import { validCampObjects } from "./camp.js";

const KEY = "darkages-save-v1";
export const BACKUP_KEY = "darkages-save-corrupt-backup";

export const SAVE_VERSION = 12;

export function newState(startLocation, now = Date.now()) {
  return {
    version: SAVE_VERSION, location: startLocation, travel: null, speed: 1,
    lastTick: now, worldPreview: null, worldResources: {}, worldFishingAssist: false, campObjects: [], worldEnemyReadyAt: 0,
  };
}

// Upgrades older saves step by step so new fields always exist.
export function migrate(save) {
  let s = { ...save };
  if ((s.version ?? 1) < 2) s = { ...s, achievements: s.achievements ?? [], ascensions: s.ascensions ?? 0 };
  if ((s.version ?? 1) < 3) s = { ...s, gear: s.gear ?? [], gearSeq: s.gearSeq ?? 0 };
  if ((s.version ?? 1) < 4) s = { ...s, rift: s.rift ?? null, riftBest: s.riftBest ?? 0 };
  if ((s.version ?? 1) < 5) s = { ...s, worldPreview: s.worldPreview ?? null };
  if ((s.version ?? 1) < 6 && s.worldPreview?.map === "proving-ground") {
    s = { ...s, worldPreview: previewSpawn() };
  }
  if ((s.version ?? 1) < 7) s = { ...s, worldResources: s.worldResources ?? {} };
  if ((s.version ?? 1) < 8) s = { ...s, worldFishingAssist: s.worldFishingAssist ?? false };
  // Version 9 adds optional removed-stump states; older resource timers remain unchanged.
  if ((s.version ?? 1) < 10) s = { ...s, campObjects: s.campObjects ?? [] };
  if ((s.version ?? 1) < 11) s = { ...s, worldEnemyReadyAt: s.worldEnemyReadyAt ?? 0 };
  // Version 12 adds names and contents to newly placed chests; older objects are unchanged.
  return { ...s, version: SAVE_VERSION };
}

const isBaseSave = (s) => !!s && typeof s === "object" && typeof s.location === "string" &&
  Number.isFinite(s.lastTick) && (s.worldResources == null || validPreviewResources(s.worldResources)) &&
  (s.worldFishingAssist == null || typeof s.worldFishingAssist === "boolean");
const hasValidCamp = (s) => s.campObjects === undefined
  ? (s.version ?? 1) < 10
  : validCampObjects(s.campObjects);
const validWorldBattle = (b) => {
  if (!Array.isArray(b.units) || !b.units.length || !Array.isArray(b.order) ||
      b.order.length !== b.units.length || !Number.isInteger(b.turn) ||
      b.turn < 0 || b.turn >= b.order.length || !Number.isInteger(b.round) || b.round < 1 ||
      !b.turnState || typeof b.turnState.moved !== "boolean" || typeof b.turnState.acted !== "boolean" ||
      !Array.isArray(b.log) || !b.log.every((line) => typeof line === "string") ||
      ![null, "win", "lose", "flee"].includes(b.result) || b.enc != null) return false;
  const tiles = (value) => Array.isArray(value) && value.every((tile) => Array.isArray(tile) && tile.length >= 2);
  if (!tiles(b.walls) || !tiles(b.heights) || !tiles(b.zones)) return false;
  const ids = new Set();
  for (const u of b.units) {
    if (!u || typeof u.uid !== "string" || ids.has(u.uid) ||
        !["party", "enemy"].includes(u.side) || typeof u.id !== "string" || typeof u.name !== "string" ||
        !["x", "y", "hp", "maxHp", "level", "atk", "def", "move", "spd"].every((key) => Number.isFinite(u[key])) ||
        !Array.isArray(u.skills) || !u.skills.every((skill) => skill && typeof skill.name === "string" &&
          (skill.status == null || typeof skill.status.kind === "string")) ||
        !Array.isArray(u.statuses) || !u.statuses.every((status) => status && typeof status.kind === "string") ||
        !Array.isArray(u.facing) || u.facing.length !== 2 || !u.facing.every(Number.isFinite)) return false;
    ids.add(u.uid);
  }
  return new Set(b.order).size === ids.size && b.order.every((uid) => ids.has(uid));
};
const hasValidEncounter = (s) => {
  if (s.worldEnemyReadyAt === undefined ? (s.version ?? 1) >= 11
    : !Number.isFinite(s.worldEnemyReadyAt) || s.worldEnemyReadyAt < 0) return false;
  const encounter = s.battle?.worldEncounter;
  if (encounter === undefined) return s.battle?.encounterId !== "forest_slime";
  const position = encounter?.returnPosition;
  return s.battle.encounterId === "forest_slime" && validWorldBattle(s.battle) && position?.map === "forest" &&
    !previewPosition(position, s.worldResources, s.campObjects).recovered;
};
const isSave = (s) => isBaseSave(s) && hasValidCamp(s) && hasValidEncounter(s);

export class InvalidCampSaveError extends Error {
  constructor() {
    super("Saved camp data is invalid. The game was not started or changed. Do not clear site data; your original save is still in this browser.");
    this.name = "InvalidCampSaveError";
  }
}

export class InvalidWorldEncounterSaveError extends Error {
  constructor() {
    super("Saved world encounter data is invalid. The game was not started or changed. Do not clear site data; your original save is still in this browser.");
    this.name = "InvalidWorldEncounterSaveError";
  }
}

// A save that cannot be parsed is kept under a backup key instead of being silently overwritten.
export function loadState(startLocation) {
  let raw = null;
  let parsed = null;
  try {
    raw = localStorage.getItem(KEY);
    if (raw) parsed = JSON.parse(raw);
  } catch {}
  if (parsed && typeof parsed === "object" && typeof parsed.location === "string" &&
      Number.isFinite(parsed.lastTick) && !hasValidCamp(parsed)) {
    throw new InvalidCampSaveError();
  }
  if (parsed && typeof parsed === "object" && typeof parsed.location === "string" &&
      Number.isFinite(parsed.lastTick) && !hasValidEncounter(parsed)) {
    throw new InvalidWorldEncounterSaveError();
  }
  if (isSave(parsed)) return migrate(parsed);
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

const toBase64 = (bytes) => {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};
const fromBase64 = (text) => Uint8Array.from(atob(String(text).trim()), (c) => c.charCodeAt(0));

export function exportSave(state) {
  return toBase64(new TextEncoder().encode(JSON.stringify(state)));
}

// Share codes are gzip-compressed saves, about a third of the length of a plain export, tagged so they are recognised.
export const CODE_PREFIX = "DA1:";
const canGzip = typeof CompressionStream === "function" && typeof DecompressionStream === "function";

async function gzip(bytes, Stream) {
  const out = new Blob([bytes]).stream().pipeThrough(new Stream("gzip"));
  return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function shareCode(state) {
  const raw = new TextEncoder().encode(JSON.stringify(state));
  return canGzip ? CODE_PREFIX + toBase64(await gzip(raw, CompressionStream)) : toBase64(raw);
}

// Accepts a share code or a plain export. Returns a migrated state, or null if the text is not a valid save.
export async function importCode(text, valid = () => true) {
  const t = String(text).trim();
  if (!t.startsWith(CODE_PREFIX)) return importSave(t, valid);
  try {
    if (!canGzip) return null;
    const json = new TextDecoder().decode(await gzip(fromBase64(t.slice(CODE_PREFIX.length)), DecompressionStream));
    const parsed = JSON.parse(json);
    return isSave(parsed) && valid(parsed) ? migrate(parsed) : null;
  } catch {
    return null;
  }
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
