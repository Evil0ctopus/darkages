import { canStand, previewMap, previewSpawn } from "./worldPreview.js";

export const FOREST_SLIME = {
  id: "forest_slime",
  map: "forest",
  x: 1200,
  y: 360,
  radius: 21,
  speed: 36,
  minX: 288,
};

function chooseDirection(slime, random) {
  const angle = random() * Math.PI * 2;
  return { ...slime, dx: Math.cos(angle), dy: Math.sin(angle), remainingMs: 1500 + random() * 2500 };
}

export function createRoamingSlime(random = Math.random) {
  return chooseDirection({ x: FOREST_SLIME.x, y: FOREST_SLIME.y }, random);
}

export function advanceRoamingSlime(slime, deltaMs, resources, random = Math.random) {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) return slime;
  const elapsed = Math.min(deltaMs, 100);
  const moving = slime.remainingMs <= 0 ? chooseDirection(slime, random) : slime;
  const distance = FOREST_SLIME.speed * elapsed / 1000;
  const x = moving.x + moving.dx * distance;
  const y = moving.y + moving.dy * distance;
  const map = previewMap.maps[FOREST_SLIME.map];
  if (x < FOREST_SLIME.minX || !canStand(x, y, map, resources, FOREST_SLIME.map)) {
    return { ...moving, remainingMs: 0 };
  }
  return { ...moving, x, y, remainingMs: moving.remainingMs - elapsed };
}

export function slimeContact(position, slime, readyAt, now = Date.now()) {
  return position.map === FOREST_SLIME.map && now >= (readyAt ?? 0) &&
    Math.hypot(position.x - slime.x, position.y - slime.y) <= FOREST_SLIME.radius;
}

export function finishWorldEncounter(state, battle, now = Date.now()) {
  const position = battle.result === "lose" ? previewSpawn() : battle.worldEncounter.returnPosition;
  const delay = battle.result === "win" ? 600000 : 10000;
  return { ...state, worldPreview: position, worldEnemyReadyAt: now + delay, battle: null };
}
