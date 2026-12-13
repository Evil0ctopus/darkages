import classes from "../data/classes.json";
import enemies from "../data/enemies.json";
import encounters from "../data/encounters.json";
import { memberLevel, knownSkills } from "./party.js";
import { recordWin } from "./quests.js";
import { gearBonus, secondarySkills } from "./equip.js";

export const W = 8;
export const H = 6;
export const MAX_PARTY = 4;

const PARTY_SPAWNS = [[0, 1], [0, 3], [1, 2], [1, 4]];
const ENEMY_SPAWNS = [[7, 1], [7, 3], [6, 2], [6, 4], [7, 2], [7, 4]];
const DEFS = { classes, enemies, encounters };

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const alive = (u) => u.hp > 0;

// Status kinds: atk_up/atk_down/def_up/def_down shift a stat by `amount`; poison and regen tick at turn start; stun skips a turn.
export const STAT_STATUS = { atk_up: ["atk", 1], atk_down: ["atk", -1], def_up: ["def", 1], def_down: ["def", -1] };
const statBonus = (u, stat) => (u.statuses ?? []).reduce((n, s) => (STAT_STATUS[s.kind]?.[0] === stat ? n + STAT_STATUS[s.kind][1] * s.amount : n), 0);
export const effAtk = (u) => Math.max(1, u.atk + statBonus(u, "atk"));
export const effDef = (u) => Math.max(0, u.def + statBonus(u, "def"));
export const hasStatus = (u, kind) => (u.statuses ?? []).some((s) => s.kind === kind);

function addStatus(u, st) {
  const cur = (u.statuses ??= []).find((s) => s.kind === st.kind);
  if (cur) Object.assign(cur, { turns: Math.max(cur.turns, st.turns), amount: Math.max(cur.amount, st.amount ?? 0) }); // refresh, don't stack
  else u.statuses.push({ kind: st.kind, turns: st.turns, amount: st.amount ?? 0 });
}
const scale = (v, per, level) => Math.round(v * (1 + per * (level - 1)));

function partyUnit(member, [x, y], defs, party) {
  const cls = defs.classes.find((c) => c.id === member.id);
  const lv = memberLevel(member);
  const s = cls.stats;
  const gear = gearBonus(member);
  const hp = scale(s.hp, 0.12, lv) + gear.hp;
  const own = knownSkills(member, defs.classes);
  const known = new Set(own.map((k) => k.name));
  const skills = [...own, ...secondarySkills(member, party, defs.classes).filter((k) => !known.has(k.name))];
  return { uid: `p:${cls.id}`, side: "party", id: cls.id, name: cls.name, level: lv, x, y, hp, maxHp: hp, statuses: [],
    atk: scale(s.atk, 0.1, lv) + gear.atk, def: scale(s.def, 0.08, lv) + gear.def, move: s.move + gear.move, spd: s.spd + gear.spd, skills };
}

function enemyUnit(id, index, [x, y], defs) {
  const e = defs.enemies[id];
  return { uid: `e${index}`, side: "enemy", id, name: e.name, level: 1, x, y, hp: e.hp, maxHp: e.hp, statuses: [],
    atk: e.atk, def: e.def, move: e.move, spd: e.spd, skills: e.skills, glyph: e.glyph, color: e.color };
}

export function createBattle(party, encounterId, defs = DEFS) {
  const enc = defs.encounters[encounterId];
  const units = [
    ...party.slice(0, MAX_PARTY).map((m, i) => partyUnit(m, PARTY_SPAWNS[i], defs, party)),
    ...enc.enemies.map((id, i) => enemyUnit(id, i, ENEMY_SPAWNS[i], defs)),
  ];
  // Fastest first; party wins ties so the player isn't punished by array order.
  const order = [...units]
    .sort((a, b) => b.spd - a.spd || (a.side === "party" ? -1 : 1) - (b.side === "party" ? -1 : 1))
    .map((u) => u.uid);
  return {
    encounterId, w: W, h: H, walls: enc.walls, units, order, turn: 0, round: 1,
    turnState: { moved: false, acted: false }, log: [`${enc.name} appears!`], result: null,
  };
}

export const getUnit = (b, uid) => b.units.find((u) => u.uid === uid);
export const activeUnit = (b) => getUnit(b, b.order[b.turn]);
export const livingUnits = (b, side) => b.units.filter((u) => alive(u) && (!side || u.side === side));

function isFree(b, x, y, ignoreUid) {
  if (x < 0 || y < 0 || x >= b.w || y >= b.h) return false;
  if (b.walls.some(([wx, wy]) => wx === x && wy === y)) return false;
  return !b.units.some((u) => alive(u) && u.uid !== ignoreUid && u.x === x && u.y === y);
}

// BFS over free tiles within the unit's move allowance.
export function reachable(b, uid) {
  const u = getUnit(b, uid);
  const seen = new Map([[`${u.x},${u.y}`, 0]]);
  const queue = [[u.x, u.y]];
  const out = [];
  while (queue.length) {
    const [x, y] = queue.shift();
    const d = seen.get(`${x},${y}`);
    if (d >= u.move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (seen.has(key) || !isFree(b, nx, ny, uid)) continue;
      seen.set(key, d + 1);
      queue.push([nx, ny]);
      out.push([nx, ny]);
    }
  }
  return out;
}

// attack/debuff hit foes, heal targets hurt allies, buff targets any ally (range 0 = self only).
export function targetsFor(b, uid, skill) {
  const u = getUnit(b, uid);
  const valid = (t) => {
    if (skill.type === "buff") return t.side === u.side;
    if (skill.type === "heal") return t.side === u.side && t.hp < t.maxHp;
    return t.side !== u.side;
  };
  return b.units.filter((t) => alive(t) && dist(u, t) <= skill.range && valid(t));
}

export function skillValue(u, skill, target) {
  const raw = Math.round(effAtk(u) * skill.mult);
  if (skill.type === "heal") return raw;
  const def = effDef(target);
  return Math.max(1, raw - (skill.magic ? Math.floor(def / 2) : def));
}

// Units a skill lands on: the target plus, for aoe skills, foes (or allies for buffs) within `aoe` tiles of it.
export function affected(b, user, skill, target) {
  if (!skill.aoe) return [target];
  return b.units.filter((t) => alive(t) && t.side === target.side && dist(t, target) <= skill.aoe);
}

function finish(b) {
  if (!livingUnits(b, "enemy").length) b.result = "win";
  else if (!livingUnits(b, "party").length) b.result = "lose";
  return b;
}

export function moveUnit(b, x, y) {
  const u = activeUnit(b);
  if (b.result || b.turnState.moved || !reachable(b, u.uid).some(([rx, ry]) => rx === x && ry === y)) return b;
  const n = structuredClone(b);
  const nu = activeUnit(n);
  nu.x = x;
  nu.y = y;
  n.turnState.moved = true;
  return n;
}

export function act(b, skillIndex, targetUid) {
  const u = activeUnit(b);
  const skill = u.skills[skillIndex];
  if (b.result || b.turnState.acted || !skill) return b;
  const target = targetsFor(b, u.uid, skill).find((t) => t.uid === targetUid);
  if (!target) return b;
  const n = structuredClone(b);
  const nu = activeUnit(n);
  const hits = affected(n, nu, skill, getUnit(n, targetUid));
  for (const nt of hits) {
    const notes = [];
    if (skill.type === "heal") {
      const healed = Math.min(skillValue(nu, skill, nt), nt.maxHp - nt.hp);
      nt.hp += healed;
      notes.push(`+${healed} HP`);
    } else if (skill.type === "attack") {
      const value = skillValue(nu, skill, nt);
      nt.hp = Math.max(0, nt.hp - value);
      notes.push(`-${value} HP${nt.hp ? "" : " (defeated)"}`);
    }
    if (skill.status && alive(nt)) {
      addStatus(nt, skill.status);
      notes.push(skill.status.kind.replace("_", " "));
    }
    n.log.push(`${nu.name} uses ${skill.name}: ${nt.name} ${notes.join(", ")}`);
  }
  n.turnState.acted = true;
  return finish(n);
}

export const MAX_ROUNDS = 40;

function tickDown(u) {
  u.statuses = (u.statuses ?? []).map((st) => ({ ...st, turns: st.turns - 1 })).filter((st) => st.turns > 0);
}

// Start-of-turn effects. Returns true if the unit can't act (dead or stunned).
function startTurn(n) {
  const u = activeUnit(n);
  for (const st of u.statuses ?? []) {
    if (st.kind === "poison") {
      u.hp = Math.max(0, u.hp - st.amount);
      n.log.push(`${u.name} suffers ${st.amount} poison${u.hp ? "" : " (defeated)"}`);
    } else if (st.kind === "regen") {
      const g = Math.min(st.amount, u.maxHp - u.hp);
      u.hp += g;
      if (g) n.log.push(`${u.name} regenerates ${g} HP`);
    }
  }
  if (!alive(u)) return true;
  if (hasStatus(u, "stun")) {
    n.log.push(`${u.name} is stunned`);
    tickDown(u);
    return true;
  }
  return false;
}

export function endTurn(b) {
  if (b.result) return b;
  const n = structuredClone(b);
  tickDown(activeUnit(n));
  do {
    n.turn += 1;
    if (n.turn >= n.order.length) {
      n.turn = 0;
      n.round += 1;
    }
    if (finish(n).result) return n;
  } while (!alive(activeUnit(n)) || startTurn(n));
  finish(n);
  if (n.result) return n;
  n.turnState = { moved: false, acted: false };
  // Safety net against stalemates: the party loses if the fight drags on.
  if (n.round > MAX_ROUNDS) {
    n.result = "lose";
    n.log.push("The battle drags on too long. You retreat.");
  }
  return n;
}

// Multi-source BFS from the given tiles over non-wall tiles, so AI paths around walls.
function distanceField(b, sources) {
  const field = new Map(sources.map((s) => [`${s.x},${s.y}`, 0]));
  const queue = sources.map((s) => [s.x, s.y]);
  while (queue.length) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (field.has(key) || nx < 0 || ny < 0 || nx >= b.w || ny >= b.h) continue;
      if (b.walls.some(([wx, wy]) => wx === nx && wy === ny)) continue;
      field.set(key, field.get(`${x},${y}`) + 1);
      queue.push([nx, ny]);
    }
  }
  return field;
}

const HEAL_BELOW = 0.5;

// Healers tend a badly hurt ally first, stepping into range if needed. Returns the new state or null.
function tryHeal(b, healIdx) {
  const u = activeUnit(b);
  const skill = u.skills[healIdx];
  const needy = (state) => targetsFor(state, u.uid, skill)
    .filter((t) => t.hp / t.maxHp < HEAL_BELOW)
    .sort((a, c) => a.hp / a.maxHp - c.hp / c.maxHp)[0];
  let cur = b;
  let target = needy(cur);
  if (!target) {
    for (const [x, y] of reachable(b, u.uid)) {
      const moved = moveUnit(b, x, y);
      if ((target = needy(moved))) {
        cur = moved;
        break;
      }
    }
  }
  return target ? act(cur, healIdx, target.uid) : null;
}

// Buffs/debuffs: cast one that would land on a unit lacking the status.
// Allies are buffed (self first); foes are debuffed (weakest first).
function trySupport(b) {
  const u = activeUnit(b);
  const foes = livingUnits(b).filter((t) => t.side !== u.side);
  const strike = u.skills.find((k) => k.type === "attack");
  const reach = u.move + (strike?.range ?? 1);
  // Only spend the action on support while approaching; once a foe can be struck, attack instead.
  if (foes.some((f) => dist(u, f) <= reach) || !foes.some((f) => dist(u, f) <= reach + 6)) return null;
  for (const [i, skill] of u.skills.entries()) {
    if (!skill.status || skill.type === "heal") continue;
    const target = targetsFor(b, u.uid, skill)
      .filter((t) => !hasStatus(t, skill.status.kind))
      .sort((a, c) => (a.uid === u.uid ? -1 : 0) - (c.uid === u.uid ? -1 : 0) || a.hp - c.hp)[0];
    if (target && skill.type !== "attack") return act(b, i, target.uid);
  }
  return null;
}

// Simple AI: heal if a heal skill is available and needed, otherwise attack the weakest foe in range,
// moving toward the closest foe first.
export function aiTurn(b) {
  if (b.result) return b;
  const u = activeUnit(b);
  const healIdx = u.skills.findIndex((s) => s.type === "heal");
  if (healIdx >= 0) {
    const healed = tryHeal(b, healIdx);
    if (healed) return endTurn(healed);
  }
  const supported = trySupport(b);
  if (supported) return endTurn(supported);
  const foes = livingUnits(b).filter((t) => t.side !== u.side);
  const attackIdx = u.skills.findIndex((s) => s.type === "attack");
  const skill = u.skills[attackIdx];
  if (!skill) return endTurn(b);
  const pickTarget = (state) => {
    const me = activeUnit(state);
    return targetsFor(state, me.uid, skill).sort((a, c) => a.hp - c.hp || dist(me, a) - dist(me, c))[0];
  };
  let cur = b;
  if (!pickTarget(cur)) {
    const field = distanceField(cur, foes);
    const at = (x, y) => field.get(`${x},${y}`) ?? Infinity;
    const best = reachable(cur, u.uid)
      .map((p) => ({ p, d: at(p[0], p[1]) }))
      .sort((a, c) => a.d - c.d)[0];
    if (best && best.d < at(u.x, u.y)) cur = moveUnit(cur, best.p[0], best.p[1]);
  }
  const target = pickTarget(cur);
  if (target) cur = act(cur, attackIdx, target.uid);
  return endTurn(cur);
}

export function runEnemyTurns(b) {
  let cur = b;
  while (!cur.result && activeUnit(cur).side === "enemy") cur = aiTurn(cur);
  return cur;
}

export const goldReward = (enc) => enc.gold ?? Math.round(enc.xp / 3);
export const jpReward = (enc) => enc.jp ?? Math.round(enc.xp / 3);

export function applyRewards(state, b, defs = DEFS) {
  if (b.result !== "win") return state;
  const enc = defs.encounters[b.encounterId];
  const fought = new Set(b.units.filter((u) => u.side === "party").map((u) => u.id));
  const party = (state.party ?? []).map((m) => (fought.has(m.id) ? { ...m, xp: (m.xp ?? 0) + enc.xp, jp: (m.jp ?? 0) + jpReward(enc) } : m));
  const inventory = { ...(state.inventory ?? {}) };
  for (const [k, n] of Object.entries(enc.drops ?? {})) inventory[k] = (inventory[k] ?? 0) + n;
  return recordWin({ ...state, party, inventory, gold: (state.gold ?? 0) + goldReward(enc) }, b.encounterId);
}
