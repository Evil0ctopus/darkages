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

// Supplies are crafted consumables spent inside a run and last until the rift closes. `party` multiplies party HP/ATK; `counters` cancel those modifiers.
export const SUPPLIES = {
  rift_feast: { name: "Rift feast", desc: "+15% party HP and +10% ATK", party: { hp: 0.15, atk: 0.1 } },
  fire_ward: { name: "Fire ward", desc: "negates Inferno", counters: ["inferno"] },
  bog_ward: { name: "Bog ward", desc: "negates Mire", counters: ["mire"] },
  aegis_draught: { name: "Aegis draught", desc: "negates Frenzied and Swift", counters: ["frenzied", "swift"] },
};

export const isBossFloor = (floor) => floor % BOSS_EVERY === 0;
export const floorScale = (floor) => FLOOR_GROWTH ** floor;
// Bosses already hit and tank far harder than other foes, so boss floors scale ATK slowly, DEF slower still
// (DEF is a ratio, so compounding it made bosses unhittable) and carry less HP. Tuned with `npm run sim`.
export const BOSS_EXP = 0.6;
export const DEF_EXP = 0.1;
export const BOSS_HP_MULT = 0.25;
export const bossScale = (floor) => floorScale(floor) ** BOSS_EXP;
// Boss floors get a longer clock; the party loses when the rounds run out.
export const roundLimit = (floor) => (isBossFloor(floor) ? 30 : 12);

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
export function riftEncounter(floor, seed = 0, supplies = []) {
  const unlocked = ORDER.slice(0, Math.min(ORDER.length, 4 + Math.floor(floor / 2)));
  const boss = isBossFloor(floor);
  const found = modifierOf(floor, seed);
  const warded = found && supplies.some((id) => SUPPLIES[id]?.counters?.includes(found.id));
  const mod = warded ? null : found;
  const count = Math.min(6, 3 + Math.floor(floor / 4) + (mod?.extra ?? 0));
  const foes = Array.from({ length: count }, (_, i) => unlocked[(floor * 7 + i * 5) % unlocked.length]);
  if (boss) foes[0] = BOSSES[(floor / BOSS_EVERY - 1) % BOSSES.length];
  const xp = Math.round(70 * 1.12 ** floor * (mod?.reward ?? 1));
  return {
    name: `Rift Floor ${floor}`, enemies: foes, walls: WALLS[floor % WALLS.length], xp, gold: Math.round(xp / 3),
    drops: riftDrops(floor), biome: BIOMES[floor % BIOMES.length], boss, scale: boss ? bossScale(floor) : floorScale(floor), ...(boss && { defScale: floorScale(floor) ** DEF_EXP, foe: { hpMult: BOSS_HP_MULT } }), rounds: roundLimit(floor),
    ...(warded && { warded: found.id }),
    ...(mod && { modifier: mod.id, zones: mod.zones, foe: mod.foe }),
  };
}

const partyBoost = (supplies, stat) => supplies.reduce((n, id) => n + (SUPPLIES[id]?.party?.[stat] ?? 0), 0);

export function createRiftBattle(party, floor, seed = 0, supplies = []) {
  const enc = riftEncounter(floor, seed, supplies);
  const made = createBattle(party, "rift", { classes, enemies, encounters: { ...encounters, rift: enc } });
  const [hp, atk] = [1 + partyBoost(supplies, "hp"), 1 + partyBoost(supplies, "atk")];
  const units = made.units.map((u) => (u.side === "party" ? { ...u, hp: Math.round(u.hp * hp), maxHp: Math.round(u.maxHp * hp), atk: Math.round(u.atk * atk) } : u));
  const log = [`${enc.name} (enemies x${enc.scale.toFixed(1)})`, ...(enc.warded ? [`Your ward negates ${MODIFIERS.find((m) => m.id === enc.warded).name}.`] : [])];
  return { ...made, units, rift: floor, enc, maxRounds: enc.rounds, log };
}

export const keysOf = (state) => state.inventory?.[RIFT_KEY] ?? 0;
export const riftFloor = (state) => state.rift?.floor ?? 0;
export const riftSeed = (state) => state.rift?.seed ?? 0;
export const riftSupplies = (state) => state.rift?.supplies ?? [];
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

export const canUseSupply = (state, id) => idle(state) && !!state.rift && !!SUPPLIES[id] && (state.inventory?.[id] ?? 0) > 0 && !riftSupplies(state).includes(id);

export function useSupply(state, id) {
  if (!canUseSupply(state, id)) return state;
  return { ...state, inventory: { ...state.inventory, [id]: state.inventory[id] - 1 }, rift: { ...state.rift, supplies: [...riftSupplies(state), id] } };
}

export const canDescend = (state) => idle(state) && !!state.rift;

export const leaveRift = (state) => (state.rift ? { ...state, rift: null } : state);

// Advances the run after a rift battle: a win goes one floor deeper, anything else closes the rift.
export function afterRiftBattle(state, finished) {
  if (!finished?.rift) return state;
  if (finished.result !== "win") return { ...state, rift: null };
  return { ...state, rift: { ...state.rift, floor: finished.rift + 1 }, riftBest: Math.max(riftBest(state), finished.rift) };
}
