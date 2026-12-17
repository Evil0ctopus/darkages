import { ZONES, act, activeUnit, endTurn, flankOf, hasStatus, heightAt, livingUnits, moveUnit, reachable, skillValue, targetsFor, zoneAt } from "./battle.js";

const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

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
function tryHeal(b, healIdx, observe) {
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
  if (!target) return null;
  if (cur !== b) observe(cur, { type: "move", uid: u.uid });
  const next = act(cur, healIdx, target.uid);
  observe(next, { type: "skill", uid: u.uid, skill, targetUid: target.uid });
  return next;
}

// Buffs/debuffs: cast one that would land on a unit lacking the status.
// Allies are buffed (self first); foes are debuffed (weakest first).
function trySupport(b, observe) {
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
    if (target && skill.type !== "attack") {
      const next = act(b, i, target.uid);
      observe(next, { type: "skill", uid: u.uid, skill, targetUid: target.uid });
      return next;
    }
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
export function aiTurn(b, observe = () => {}) {
  if (b.result) return b;
  const finish = (state) => {
    const next = endTurn(state);
    observe(next, { type: "turn" });
    return next;
  };
  const u = activeUnit(b);
  const healIdx = u.skills.findIndex((s) => s.type === "heal");
  if (healIdx >= 0) {
    const healed = tryHeal(b, healIdx, observe);
    if (healed) return finish(healed);
  }
  const supported = trySupport(b, observe);
  if (supported) return finish(supported);
  const attackIdx = u.skills.findIndex((s) => s.type === "attack");
  const skill = u.skills[attackIdx];
  if (!skill) return finish(b);
  const strike = chooseStrike(b, skill, u.ai);
  if (strike) {
    const cur = strike.x === u.x && strike.y === u.y ? b : moveUnit(b, strike.x, strike.y);
    if (cur !== b) observe(cur, { type: "move", uid: u.uid });
    const next = act(cur, attackIdx, strike.uid);
    observe(next, { type: "skill", uid: u.uid, skill, targetUid: strike.uid });
    return finish(next);
  }
  if (u.ai === "guardian") return finish(b);
  const foes = livingUnits(b).filter((t) => t.side !== u.side);
  const field = distanceField(b, foes);
  const at = (x, y) => field.get(`${x},${y}`) ?? Infinity;
  const step = reachable(b, u.uid)
    .map((p) => ({ p, d: at(p[0], p[1]) + zonePenalty(b, p[0], p[1]) / 4 }))
    .sort((a, c) => a.d - c.d)[0];
  const next = step && step.d < at(u.x, u.y) ? moveUnit(b, step.p[0], step.p[1]) : b;
  if (next !== b) observe(next, { type: "move", uid: u.uid });
  return finish(next);
}

export function runEnemyTurns(b) {
  let cur = b;
  while (!cur.result && activeUnit(cur).side === "enemy") cur = aiTurn(cur);
  return cur;
}
