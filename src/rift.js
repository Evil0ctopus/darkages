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
const ORDER = ["slime", "wolf", "bandit", "bandit_archer", "bat", "crab", "skeleton", "wraith", "harpy", "golem", "fallen_knight", "dire_bear", "crystal_golem", "drake", "cinder_imp", "magma_colossus"];
// Boss floors rotate through the story bosses.
const BOSSES = ["drake", "void_seraph", "caldera_tyrant"];
const BIOMES = ["ruins", "crypt", "marsh", "forest", "keep"];
const WALLS = [[[3, 1], [4, 4]], [[3, 2], [3, 3], [4, 1]], [[4, 0], [4, 5], [3, 3]], [[3, 1], [3, 4], [4, 2], [4, 3]]];

// Rotating floor modifiers (never on boss floors or the first two floors); each changes the battlefield, the foes or the rewards.
export const MODIFIERS = [
  { id: "inferno", name: "Inferno", desc: "flame tiles scorch the field", zones: [[2, 1, "flame"], [5, 4, "flame"], [2, 4, "flame"], [5, 1, "flame"]] },
  { id: "mire", name: "Mire", desc: "poisonous bog tiles", zones: [[2, 2, "mire"], [5, 3, "mire"], [2, 3, "mire"], [5, 2, "mire"]] },
  { id: "sanctuary", name: "Sanctuary", desc: "healing springs mend everyone", zones: [[2, 2, "spring"], [5, 3, "spring"]] },
  { id: "armored", name: "Armored", desc: "foes have +30% DEF", foe: { defMult: 1.3 } },
  { id: "swift", name: "Swift", desc: "foes are faster (+3 SPD, +1 MOVE)", foe: { spd: 3, move: 1 } },
  { id: "frenzied", name: "Frenzied", desc: "foes hit 30% harder", foe: { atkMult: 1.3 } },
  { id: "brittle", name: "Brittle", desc: "foes have -30% HP but +20% ATK", foe: { hpMult: 0.7, atkMult: 1.2 } },
  { id: "bountiful", name: "Bountiful", desc: "an extra foe, but +50% XP and gold", extra: 1, reward: 1.5 },
];

export const isBossFloor = (floor) => floor % BOSS_EVERY === 0;
export const floorScale = (floor) => FLOOR_GROWTH ** floor;
// Boss floors get a longer clock; the party loses when the rounds run out.
export const roundLimit = (floor) => (isBossFloor(floor) ? 18 : 12);

// The weekly seed shifts which modifier lands on which floor, so every week's rift plays differently.
export const weekSeed = (now = Date.now()) => Math.floor((now / 86400000 + 3) / 7);
export const modifierOf = (floor, seed = 0) => (floor < 3 || isBossFloor(floor) ? null : MODIFIERS[(floor * 7 + Math.floor(floor / 2) * 3 + seed) % MODIFIERS.length]);

export function riftDrops(floor) {
  const drops = { mithril_ore: 1 + Math.floor(floor / 4) };
  if (floor % 3 === 0) drops.drake_scale = 1 + Math.floor(floor / 9);
  if (isBossFloor(floor)) drops.star_shard = 1 + Math.floor(floor / 10);
  if (floor % KEY_REFUND_EVERY === 0) drops[RIFT_KEY] = 1;
  return drops;
}

// Deterministic per floor so a saved rift battle and a rebuilt one always agree.
export function riftEncounter(floor, seed = 0) {
  const unlocked = ORDER.slice(0, Math.min(ORDER.length, 4 + Math.floor(floor / 2)));
  const boss = isBossFloor(floor);
  const mod = modifierOf(floor, seed);
  const count = Math.min(6, 3 + Math.floor(floor / 4) + (mod?.extra ?? 0));
  const foes = Array.from({ length: count }, (_, i) => unlocked[(floor * 7 + i * 5) % unlocked.length]);
  if (boss) foes[0] = BOSSES[(floor / BOSS_EVERY - 1) % BOSSES.length];
  const xp = Math.round(70 * 1.12 ** floor * (mod?.reward ?? 1));
  return {
    name: `Rift Floor ${floor}`, enemies: foes, walls: WALLS[floor % WALLS.length], xp, gold: Math.round(xp / 3),
    drops: riftDrops(floor), biome: BIOMES[floor % BIOMES.length], boss, scale: floorScale(floor), rounds: roundLimit(floor),
    ...(mod && { modifier: mod.id, zones: mod.zones, foe: mod.foe }),
  };
}

export function createRiftBattle(party, floor, seed = 0) {
  const enc = riftEncounter(floor, seed);
  const b = createBattle(party, "rift", { classes, enemies, encounters: { ...encounters, rift: enc } });
  return { ...b, rift: floor, enc, maxRounds: enc.rounds, log: [`${enc.name} (enemies x${enc.scale.toFixed(1)})`] };
}

export const keysOf = (state) => state.inventory?.[RIFT_KEY] ?? 0;
export const riftFloor = (state) => state.rift?.floor ?? 0;
export const riftSeed = (state) => state.rift?.seed ?? 0;
export const riftBest = (state) => state.riftBest ?? 0;

const idle = (state) => !state.travel && !state.battle && (state.party ?? []).length > 0;

// Spends a key to open the rift at floor 1.
export function canEnterRift(state) {
  return idle(state) && !state.rift && keysOf(state) > 0;
}

export function enterRift(state, seed = weekSeed()) {
  if (!canEnterRift(state)) return state;
  return { ...state, inventory: { ...state.inventory, [RIFT_KEY]: keysOf(state) - 1 }, rift: { floor: 1, seed } };
}

export const canDescend = (state) => idle(state) && !!state.rift;

export const leaveRift = (state) => (state.rift ? { ...state, rift: null } : state);

// Advances the run after a rift battle: a win goes one floor deeper, anything else closes the rift.
export function afterRiftBattle(state, finished) {
  if (!finished?.rift) return state;
  if (finished.result !== "win") return { ...state, rift: null };
  return { ...state, rift: { ...state.rift, floor: finished.rift + 1 }, riftBest: Math.max(riftBest(state), finished.rift) };
}
