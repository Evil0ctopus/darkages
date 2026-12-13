import enemies from "../data/enemies.json";
import encounters from "../data/encounters.json";
import classes from "../data/classes.json";
import { createBattle } from "./battle.js";

import { RIFT_KEY } from "./riftKey.js";

export { RIFT_KEY };
export const FLOOR_GROWTH = 1.15;
export const BOSS_EVERY = 5;
export const KEY_REFUND_EVERY = 10;

// Weakest to strongest; deeper floors unlock more of the list.
const ORDER = ["slime", "wolf", "bandit", "bandit_archer", "bat", "crab", "skeleton", "wraith", "harpy", "golem", "fallen_knight", "dire_bear", "crystal_golem", "drake"];
const BIOMES = ["ruins", "crypt", "marsh", "forest", "keep"];
const WALLS = [[[3, 1], [4, 4]], [[3, 2], [3, 3], [4, 1]], [[4, 0], [4, 5], [3, 3]], [[3, 1], [3, 4], [4, 2], [4, 3]]];

export const isBossFloor = (floor) => floor % BOSS_EVERY === 0;
export const floorScale = (floor) => FLOOR_GROWTH ** floor;
// Boss floors get a longer clock; the party loses when the rounds run out.
export const roundLimit = (floor) => (isBossFloor(floor) ? 18 : 12);

export function riftDrops(floor) {
  const drops = { mithril_ore: 1 + Math.floor(floor / 4) };
  if (floor % 3 === 0) drops.drake_scale = 1 + Math.floor(floor / 9);
  if (isBossFloor(floor)) drops.star_shard = 1 + Math.floor(floor / 10);
  if (floor % KEY_REFUND_EVERY === 0) drops[RIFT_KEY] = 1;
  return drops;
}

// Deterministic per floor so a saved rift battle and a rebuilt one always agree.
export function riftEncounter(floor) {
  const unlocked = ORDER.slice(0, Math.min(ORDER.length, 4 + Math.floor(floor / 2)));
  const boss = isBossFloor(floor);
  const count = Math.min(6, 3 + Math.floor(floor / 4));
  const foes = Array.from({ length: count }, (_, i) => unlocked[(floor * 7 + i * 5) % unlocked.length]);
  if (boss) foes[0] = "drake";
  const xp = Math.round(70 * 1.12 ** floor);
  return {
    name: `Rift Floor ${floor}`, enemies: foes, walls: WALLS[floor % WALLS.length], xp, gold: Math.round(xp / 3),
    drops: riftDrops(floor), biome: BIOMES[floor % BIOMES.length], boss, scale: floorScale(floor), rounds: roundLimit(floor),
  };
}

export function createRiftBattle(party, floor) {
  const enc = riftEncounter(floor);
  const b = createBattle(party, "rift", { classes, enemies, encounters: { ...encounters, rift: enc } });
  return { ...b, rift: floor, enc, maxRounds: enc.rounds, log: [`${enc.name} (enemies x${enc.scale.toFixed(1)})`] };
}

export const keysOf = (state) => state.inventory?.[RIFT_KEY] ?? 0;
export const riftFloor = (state) => state.rift?.floor ?? 0;
export const riftBest = (state) => state.riftBest ?? 0;

const idle = (state) => !state.travel && !state.battle && (state.party ?? []).length > 0;

// Spends a key to open the rift at floor 1.
export function canEnterRift(state) {
  return idle(state) && !state.rift && keysOf(state) > 0;
}

export function enterRift(state) {
  if (!canEnterRift(state)) return state;
  return { ...state, inventory: { ...state.inventory, [RIFT_KEY]: keysOf(state) - 1 }, rift: { floor: 1 } };
}

export const canDescend = (state) => idle(state) && !!state.rift;

export const leaveRift = (state) => (state.rift ? { ...state, rift: null } : state);

// Advances the run after a rift battle: a win goes one floor deeper, anything else closes the rift.
export function afterRiftBattle(state, finished) {
  if (!finished?.rift) return state;
  if (finished.result !== "win") return { ...state, rift: null };
  return { ...state, rift: { floor: finished.rift + 1 }, riftBest: Math.max(riftBest(state), finished.rift) };
}
