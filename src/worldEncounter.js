import { previewSpawn } from "./worldPreview.js";

export const FOREST_SLIME = {
  id: "forest_slime",
  map: "forest",
  x: 1200,
  y: 360,
  radius: 25,
  patrol: 48,
  periodMs: 4000,
};

export function roamingSlime(elapsedMs, reducedMotion = false) {
  const phase = reducedMotion ? 0 : Math.sin(elapsedMs * 2 * Math.PI / FOREST_SLIME.periodMs);
  return { x: FOREST_SLIME.x + FOREST_SLIME.patrol * phase, y: FOREST_SLIME.y };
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
