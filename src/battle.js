import { ascensionBonus } from "./prestige.js";
import classes from "../data/classes.json";
import enemies from "../data/enemies.json";
import encounters from "../data/encounters.json";
import { memberLevel, knownSkills, passiveTotals, MAX_PARTY } from "./party.js";
import { recordWin } from "./quests.js";
import { RIFT_KEY } from "./riftKey.js";
import { perkValue } from "./perks.js";
import { gearBonus, gearEffects, secondarySkills } from "./equip.js";

export const W = 8;
export const H = 6;
export { MAX_PARTY };

const PARTY_SPAWNS = [[0, 1], [0, 3], [1, 2], [1, 4]];
const ENEMY_SPAWNS = [[7, 1], [7, 3], [6, 2], [6, 4], [7, 2], [7, 4]];
const DEFS = { classes, enemies, encounters };

// Terrain: units climb at most JUMP height per step. Facing and height modify attack damage.
export const JUMP = 1;
export const DEF_SCALE = 8;
export const ZONES = { mire: { damage: 2 }, flame: { damage: 3 }, spring: { heal: 3 } };
export const FLANK_MULT = { front: 1, side: 1.15, back: 1.3 };
const HEIGHT_STEP = 0.1;
const DEFAULT_FACING = { party: [1, 0], enemy: [-1, 0] };

export const heightAt = (b, x, y) => (b.heights ?? []).find(([hx, hy]) => hx === x && hy === y)?.[2] ?? 0;
export const zoneAt = (b, x, y) => (b.zones ?? []).find(([zx, zy]) => zx === x && zy === y)?.[2] ?? null;
export const facingOf = (u) => u.facing ?? DEFAULT_FACING[u.side];

// Where the attacker stands relative to the target's facing.
export function flankOf(attacker, target) {
  const [fx, fy] = facingOf(target);
  const dx = attacker.x - target.x, dy = attacker.y - target.y;
  const forward = fx * dx + fy * dy;
  const lateral = Math.abs(fx * dy - fy * dx);
  if (forward < 0 && -forward >= lateral) return "back";
  return lateral > Math.abs(forward) ? "side" : "front";
}

const faceToward = (from, to) => {
  const dx = to.x - from.x, dy = to.y - from.y;
  return Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx) || 1, 0] : [0, Math.sign(dy)];
};

export function attackModifier(b, attacker, target) {
  const diff = Math.max(-2, Math.min(2, heightAt(b, attacker.x, attacker.y) - heightAt(b, target.x, target.y)));
  return FLANK_MULT[flankOf(attacker, target)] * (1 + HEIGHT_STEP * diff);
}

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

// Level-scaled base stats plus gear; shared by battles and the character screen.
export function memberStats(member, classDefs = classes) {
  const s = classDefs.find((c) => c.id === member.id).stats;
  const lv = memberLevel(member);
  const base = { hp: scale(s.hp, 0.12, lv), atk: scale(s.atk, 0.1, lv), def: scale(s.def, 0.08, lv), move: s.move, spd: s.spd };
  const gear = gearBonus(member);
  const perks = passiveTotals(member).bonus;
  const mult = { hp: 1 + perkValue(member.asc, "vigor"), atk: 1 + perkValue(member.asc, "might") };
  return { base, gear, perks, total: Object.fromEntries(Object.keys(base).map((k) => [k, Math.round((base[k] + gear[k] + perks[k]) * (mult[k] ?? 1))])) };
}

function partyUnit(member, [x, y], defs, party) {
  const cls = defs.classes.find((c) => c.id === member.id);
  const lv = memberLevel(member);
  const { total } = memberStats(member, defs.classes);
  const own = knownSkills(member, defs.classes);
  const known = new Set(own.map((k) => k.name));
  const skills = [...own, ...secondarySkills(member, party, defs.classes).filter((k) => !known.has(k.name))];
  return { uid: `p:${cls.id}`, side: "party", id: cls.id, name: member.name ?? cls.name, level: lv, x, y, hp: total.hp, maxHp: total.hp, statuses: [], facing: [...DEFAULT_FACING.party], ai: "brute",
    atk: total.atk, def: total.def, move: total.move, spd: total.spd, skills, perk: passiveTotals(member).perk, fx: gearEffects(member) };
}

function enemyUnit(id, index, [x, y], defs, mult = 1) {
  const e = defs.enemies[id];
  const hp = Math.round(e.hp * mult);
  return { uid: `e${index}`, side: "enemy", id, name: e.name, level: 1, x, y, hp, maxHp: hp, statuses: [], facing: [...DEFAULT_FACING.enemy], ai: e.ai ?? "brute",
    atk: Math.round(e.atk * mult), def: Math.round(e.def * mult), move: e.move, spd: e.spd, skills: e.skills, glyph: e.glyph, color: e.color };
}

export function createBattle(party, encounterId, defs = DEFS) {
  const enc = defs.encounters[encounterId];
  const units = [
    ...party.slice(0, MAX_PARTY).map((m, i) => partyUnit(m, PARTY_SPAWNS[i], defs, party)),
    ...enc.enemies.map((id, i) => enemyUnit(id, i, ENEMY_SPAWNS[i], defs, enc.scale ?? 1)),
  ];
  // Fastest first; party wins ties so the player isn't punished by array order.
  const order = [...units]
    .sort((a, b) => b.spd - a.spd || (a.side === "party" ? -1 : 1) - (b.side === "party" ? -1 : 1))
    .map((u) => u.uid);
  return {
    encounterId, w: W, h: H, walls: enc.walls, heights: enc.heights ?? [], zones: enc.zones ?? [], units, order, turn: 0, round: 1,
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
      if (seen.has(key) || !isFree(b, nx, ny, uid) || Math.abs(heightAt(b, nx, ny) - heightAt(b, x, y)) > JUMP) continue;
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

// Pass the battle to include flanking and height modifiers.
export function skillValue(u, skill, target, b = null) {
  const raw = Math.round(effAtk(u) * skill.mult);
  if (skill.type === "heal") return raw;
  const def = effDef(target);
  // Defense is a ratio, not a flat cut, so stacked gear can't reduce hits to 1 damage.
  const base = Math.max(1, Math.round((raw * DEF_SCALE) / (DEF_SCALE + (skill.magic ? Math.floor(def / 2) : def))));
  return b ? Math.max(1, Math.round(base * attackModifier(b, u, target))) : base;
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
  nu.facing = faceToward(u, { x, y });
  nu.x = x;
  nu.y = y;
  n.turnState.moved = true;
  return n;
}

export function act(b, skillIndex, targetUid, rng = Math.random) {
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
      let value = skillValue(nu, skill, nt, n);
      const flank = flankOf(nu, nt);
      const crit = nu.fx?.crit && rng() * 100 < nu.fx.crit;
      if (crit) value = Math.round(value * 1.5);
      const execute = nu.fx?.execute && nt.hp / nt.maxHp < 0.3;
      if (execute) value = Math.round(value * 1.5);
      if (nt.fx?.bulwark) value = Math.max(1, Math.round(value * 0.85));
      nt.hp = Math.max(0, nt.hp - value);
      notes.push(`-${value} HP${flank === "front" ? "" : ` (${flank} hit)`}${crit ? " (critical)" : ""}${execute ? " (execute)" : ""}${nt.hp ? "" : " (defeated)"}`);
      if (nu.fx?.tempest) {
        const splash = Math.max(1, Math.round(value / 2));
        for (const o of n.units) {
          if (!alive(o) || o.side !== nt.side || o.uid === nt.uid || dist(o, nt) > 1 || hits.some((h) => h.uid === o.uid)) continue;
          o.hp = Math.max(0, o.hp - splash);
          notes.push(`${o.name} takes ${splash} splash${o.hp ? "" : " (defeated)"}`);
        }
      }
      const drain = nu.fx?.lifesteal ? Math.min(Math.max(1, Math.round((value * nu.fx.lifesteal) / 100)), nu.maxHp - nu.hp) : 0;
      if (drain > 0) {
        nu.hp += drain;
        notes.push(`drains ${drain}`);
      }
      const reflect = skill.range <= 1 && nt.fx?.thorns ? Math.max(1, Math.round((value * nt.fx.thorns) / 100)) : 0;
      if (reflect) {
        nu.hp = Math.max(0, nu.hp - reflect);
        notes.push(`${nt.name}'s thorns hit for ${reflect}${nu.hp ? "" : " (defeated)"}`);
      }
      if (nu.fx?.venom && alive(nt)) addStatus(nt, { kind: "poison", turns: 3, amount: nu.fx.venom });
      if (nu.fx?.rend && alive(nt)) addStatus(nt, { kind: "def_down", turns: 2, amount: 2 });
      const back = alive(nt) && skill.range <= 1 && nt.perk?.counter ? Math.max(1, Math.round((value * nt.perk.counter) / 100)) : 0;
      if (back) {
        nu.hp = Math.max(0, nu.hp - back);
        notes.push(`${nt.name} counters for ${back}${nu.hp ? "" : " (defeated)"}`);
      }
    }
    if (skill.status && alive(nt)) {
      addStatus(nt, skill.status);
      notes.push(skill.status.kind.replace("_", " "));
    }
    n.log.push(`${nu.name} uses ${skill.name}: ${nt.name} ${notes.join(", ")}`);
  }
  if (skill.type !== "buff") nu.facing = faceToward(nu, getUnit(n, targetUid));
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
  if (u.fx?.ward && alive(u) && u.hp < u.maxHp) {
    const g = Math.min(Math.max(1, Math.round(u.maxHp * 0.06)), u.maxHp - u.hp);
    u.hp += g;
    n.log.push(`${u.name}'s ward restores ${g} HP`);
  }
  if (u.perk?.regen && alive(u) && u.hp < u.maxHp) {
    const g = Math.min(Math.max(1, Math.round((u.maxHp * u.perk.regen) / 100)), u.maxHp - u.hp);
    u.hp += g;
    n.log.push(`${u.name} recovers ${g} HP`);
  }
  const zone = ZONES[zoneAt(n, u.x, u.y)];
  if (zone?.damage) {
    u.hp = Math.max(0, u.hp - zone.damage);
    n.log.push(`${u.name} is hurt by the ground for ${zone.damage}${u.hp ? "" : " (defeated)"}`);
  } else if (zone?.heal && u.hp < u.maxHp) {
    const g = Math.min(zone.heal, u.maxHp - u.hp);
    u.hp += g;
    n.log.push(`${u.name} is soothed for ${g} HP`);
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
  if (n.round > (n.maxRounds ?? MAX_ROUNDS)) {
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

const zonePenalty = (b, x, y) => (ZONES[zoneAt(b, x, y)]?.damage ?? 0) * 4;

// Picks the best (tile, target) pair for the main attack. `ai` shapes the choice:
// brute = most damage, sniper = fire from far away and high ground, assassin = go for flanks and frail targets.
function chooseStrike(b, skill, ai) {
  const u = activeUnit(b);
  let best = null;
  for (const [x, y] of [[u.x, u.y], ...reachable(b, u.uid)]) {
    const stay = x === u.x && y === u.y;
    const st = stay ? b : moveUnit(b, x, y);
    const me = activeUnit(st);
    for (const t of targetsFor(st, me.uid, skill)) {
      const dmg = skillValue(me, skill, t, st);
      let score = Math.min(dmg, t.hp) + (dmg >= t.hp ? 40 : 0) - zonePenalty(st, x, y) + (stay ? 0.01 : 0);
      if (ai === "sniper") score += 3 * dist(me, t) + 2 * heightAt(st, x, y);
      if (ai === "assassin") score += (flankOf(me, t) === "back" ? 15 : 0) - t.maxHp * 0.15;
      if (!best || score > best.score) best = { score, x, y, uid: t.uid };
    }
  }
  return best;
}

// AI: heal or buff when useful, otherwise strike the best target (see chooseStrike), otherwise close in.
// Guardians hold their ground until a foe comes within reach.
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
  const attackIdx = u.skills.findIndex((s) => s.type === "attack");
  const skill = u.skills[attackIdx];
  if (!skill) return endTurn(b);
  const strike = chooseStrike(b, skill, u.ai);
  if (strike) {
    const cur = strike.x === u.x && strike.y === u.y ? b : moveUnit(b, strike.x, strike.y);
    return endTurn(act(cur, attackIdx, strike.uid));
  }
  if (u.ai === "guardian") return endTurn(b);
  const foes = livingUnits(b).filter((t) => t.side !== u.side);
  const field = distanceField(b, foes);
  const at = (x, y) => field.get(`${x},${y}`) ?? Infinity;
  const step = reachable(b, u.uid)
    .map((p) => ({ p, d: at(p[0], p[1]) + zonePenalty(b, p[0], p[1]) / 4 }))
    .sort((a, c) => a.d - c.d)[0];
  return endTurn(step && step.d < at(u.x, u.y) ? moveUnit(b, step.p[0], step.p[1]) : b);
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
  const enc = b.enc ?? defs.encounters[b.encounterId];
  const bonus = ascensionBonus(state);
  const firstClear = enc.boss && !state.stats?.wins?.[b.encounterId] ? enc.firstClearGold ?? 0 : 0;
  const fought = new Set(b.units.filter((u) => u.side === "party").map((u) => u.id));
  const party = (state.party ?? []).map((m) => (fought.has(m.id) ? { ...m, xp: (m.xp ?? 0) + Math.round(enc.xp * bonus), jp: (m.jp ?? 0) + Math.round((jpReward(enc) * (100 + passiveTotals(m).perk.jp)) / 100) } : m));
  const inventory = { ...(state.inventory ?? {}) };
  for (const [k, n] of Object.entries(enc.drops ?? {})) inventory[k] = (inventory[k] ?? 0) + n;
  if (enc.boss && !b.rift) inventory[RIFT_KEY] = (inventory[RIFT_KEY] ?? 0) + 1; // story bosses drop a rift key
  const next = { ...state, stats: { ...state.stats, battles: (state.stats?.battles ?? 0) + 1 }, party, inventory, gold: (state.gold ?? 0) + Math.round(goldReward(enc) * bonus * (1 + perkValue(state.perks, "fortune"))) + firstClear };
  return b.rift ? next : recordWin(next, b.encounterId);
}
