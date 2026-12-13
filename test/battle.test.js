import classes from "../data/classes.json";
import encounters from "../data/encounters.json";
import enemies from "../data/enemies.json";
import { describe, it, expect } from "vitest";
import {
  createBattle, activeUnit, reachable, moveUnit, act, endTurn, getUnit, applyRewards, livingUnits, effAtk, effDef, flankOf, skillValue, heightAt, JUMP,
} from "../src/battle.js";
import { aiTurn } from "../src/battleAi.js";

const party = (ids, xp = 0) => ids.map((id) => ({ id, xp, learned: classes.find((c) => c.id === id).skills.map((k) => k.name) }));

// Plays a whole battle with the AI controlling both sides.
function simulate(b) {
  for (let i = 0; i < 400 && !b.result; i++) b = aiTurn(b);
  return b;
}

describe("tactical battle", () => {
  it("orders turns by speed, party first on ties", () => {
    const b = createBattle(party(["knight", "thief"]), "slime_swarm");
    expect(b.order[0]).toBe("p:thief");
    expect(activeUnit(b).uid).toBe("p:thief");
  });

  it("movement respects range, walls and occupied tiles", () => {
    const b = createBattle(party(["thief"]), "slime_swarm");
    const tiles = reachable(b, "p:thief");
    expect(tiles.every(([x, y]) => Math.abs(x - 0) + Math.abs(y - 1) <= 5)).toBe(true);
    expect(tiles.some(([x, y]) => x === 3 && y === 2)).toBe(false); // wall
    expect(tiles.some(([x, y]) => x === 0 && y === 1)).toBe(false); // own tile
    expect(moveUnit(b, 3, 2)).toBe(b);
    const moved = moveUnit(b, 2, 1);
    expect(getUnit(moved, "p:thief").x).toBe(2);
    expect(moveUnit(moved, 1, 1)).toBe(moved); // only one move per turn
  });

  it("damage uses defense (halved against magic) and heals cap at max HP", () => {
    let b = createBattle(party(["black_mage", "white_healer"]), "slime_swarm");
    b.units.find((u) => u.uid === "e0").x = 3;
    b.units.find((u) => u.uid === "e0").y = 1;
    b.units.find((u) => u.uid === "p:black_mage").x = 2;
    b.order = ["p:black_mage", "p:white_healer", "e0", "e1", "e2"];
    b.turn = 0;
    const out = act(b, 0, "e0");
    // atk 12 * 1.3 = 16, scaled by DEF_SCALE / (DEF_SCALE + floor(def 2 / 2)) = 8/9 -> 14
    expect(getUnit(out, "e0").hp).toBe(26 - 14);
    const hurt = structuredClone(b);
    getUnit(hurt, "p:white_healer").hp = getUnit(hurt, "p:white_healer").maxHp - 1;
    hurt.order = ["p:white_healer", ...hurt.order.filter((u) => u !== "p:white_healer")];
    const heal = act(hurt, 0, "p:white_healer");
    expect(getUnit(heal, "p:white_healer").hp).toBe(getUnit(heal, "p:white_healer").maxHp);
  });

  it("rejects out-of-range targets and double actions", () => {
    const b = createBattle(party(["knight"]), "slime_swarm");
    expect(act(b, 0, "e0")).toBe(b);
  });

  it("enemy AI closes distance and attacks", () => {
    let b = createBattle(party(["knight"]), "slime_swarm");
    b = endTurn(b); // slimes are slower, but knight is the only party unit; step to an enemy
    while (activeUnit(b).side === "party") b = endTurn(b);
    const before = getUnit(b, activeUnit(b).uid).x;
    b = aiTurn(b);
    expect(b.units.find((u) => u.side === "enemy" && u.x < before)).toBeDefined();
  });

  it("a balanced level 1 team beats the early encounters; rewards grant xp and drops", () => {
    const team = party(["knight", "archer", "monk", "thief"]);
    for (const id of ["slime_swarm", "wolf_pack"]) {
      const end = simulate(createBattle(team, id));
      expect(end.result, id).toBe("win");
    }
    const end = simulate(createBattle(team, "slime_swarm"));
    const next = applyRewards({ party: team, inventory: { herb: 1 } }, end);
    expect(next.party[0].xp).toBe(60);
    expect(next.inventory.herb).toBe(3);
    expect(applyRewards({ party: team }, { ...end, result: "lose" }).party[0].xp).toBe(0);
  });

  it("ends a stalemate after the round cap", () => {
    let b = createBattle(party(["knight"]), "slime_swarm");
    b.round = 40;
    b.turn = b.order.length - 1;
    expect(endTurn(b).result).toBe("lose");
  });

  it("a lone level 1 unit loses to the keep gate", () => {
    const end = simulate(createBattle(party(["knight"]), "keep_gate"));
    expect(end.result).toBe("lose");
    expect(livingUnits(end, "party")).toHaveLength(0);
  });

  it("healers mend a badly hurt ally instead of attacking", () => {
    let b = createBattle(party(["knight", "white_healer"]), "slime_swarm");
    getUnit(b, "p:knight").hp = 5;
    b.order = ["p:white_healer", ...b.order.filter((u) => u !== "p:white_healer")];
    b.turn = 0;
    const out = aiTurn(b);
    expect(getUnit(out, "p:knight").hp).toBeGreaterThan(5);
    expect(out.log.some((l) => l.includes("Mend"))).toBe(true);
  });

  it("battle state survives a JSON round trip", () => {
    const b = act(moveUnit(createBattle(party(["archer", "knight"]), "wolf_pack"), 1, 1), 0, "none");
    expect(JSON.parse(JSON.stringify(b))).toEqual(b);
  });

  it("the keep gate needs forged gear for a mid-level team", () => {
    const ids = ["knight", "archer", "monk", "thief"];
    const plain = ids.map((id) => ({ id, xp: 200 }));
    const weapons = { knight: "iron_sword", archer: "ironbark_bow", monk: "iron_knuckles", thief: "iron_dagger" };
    const geared = ids.map((id) => ({ id, xp: 200, equip: { weapon: weapons[id], armor: "iron_mail" } }));
    expect(simulate(createBattle(plain, "keep_gate")).result).toBe("lose");
    expect(simulate(createBattle(geared, "keep_gate")).result).toBe("win");
  });
});

describe("skills v2: statuses and area skills", () => {
  const setup = (ids, enc = "slime_swarm") => {
    const b = createBattle(party(ids), enc);
    b.order = [...ids.map((i) => `p:${i}`), ...b.units.filter((u) => u.side === "enemy").map((u) => u.uid)];
    b.turn = 0;
    return b;
  };
  const place = (b, uid, x, y) => Object.assign(getUnit(b, uid), { x, y });
  const skillIdx = (b, name) => activeUnit(b).skills.findIndex((k) => k.name === name);

  it("buffs shift effective stats and expire after the unit's turns", () => {
    let b = setup(["knight"]);
    const k = getUnit(b, "p:knight");
    b = act(b, skillIdx(b, "Guard Up"), "p:knight");
    expect(effDef(getUnit(b, "p:knight"))).toBe(k.def + 4);
    for (let i = 0; i < 3; i++) {
      b = endTurn(b);
      while (activeUnit(b).side === "enemy") b = endTurn(b);
    }
    expect(effDef(getUnit(b, "p:knight"))).toBe(k.def);
  });

  it("debuffs refresh instead of stacking", () => {
    let b = setup(["thief"]);
    place(b, "e0", 2, 1);
    const i = skillIdx(b, "Smoke Bomb");
    b = act(b, i, "e0");
    const atk = effAtk(getUnit(b, "e0"));
    expect(atk).toBe(getUnit(b, "e0").atk - 3);
    b.turnState.acted = false;
    b = act(b, i, "e0");
    expect(effAtk(getUnit(b, "e0"))).toBe(atk);
  });

  it("area skills hit every foe near the target, not allies", () => {
    let b = setup(["black_mage", "knight"]);
    place(b, "e0", 3, 1);
    place(b, "e1", 4, 1);
    place(b, "e2", 7, 5);
    place(b, "p:knight", 3, 0);
    const out = act(b, skillIdx(b, "Fire Burst"), "e0");
    expect(getUnit(out, "e0").hp).toBeLessThan(26);
    expect(getUnit(out, "e1").hp).toBeLessThan(26);
    expect(getUnit(out, "e2").hp).toBe(26);
    expect(getUnit(out, "p:knight").hp).toBe(getUnit(b, "p:knight").hp);
  });

  it("poison ticks at turn start and stun skips a turn", () => {
    let b = setup(["archer"]);
    place(b, "e0", 3, 1);
    b = act(b, skillIdx(b, "Poison Arrow"), "e0");
    const hp = getUnit(b, "e0").hp;
    b = endTurn(b);
    expect(getUnit(b, "e0").hp).toBe(hp - 3);

    let s = setup(["knight"]);
    place(s, "e0", 1, 1);
    place(s, "p:knight", 0, 1);
    s = act(s, skillIdx(s, "Shield Bash"), "e0");
    s = endTurn(s);
    expect(activeUnit(s).uid).toBe("e1"); // e0 skipped
    expect(s.log.some((l) => l.includes("is stunned"))).toBe(true);
  });

  it("poison can finish the last enemy", () => {
    let b = setup(["archer"], "slime_swarm");
    for (const u of b.units.filter((u) => u.side === "enemy")) u.hp = 1;
    place(b, "e0", 3, 1);
    getUnit(b, "e1").hp = 0;
    getUnit(b, "e2").hp = 0;
    b = act(b, skillIdx(b, "Poison Arrow"), "e0");
    expect(b.result).toBe("win");
  });

  it("unlearned skills are unavailable and JP is awarded on victory", () => {
    const fresh = createBattle([{ id: "knight", xp: 0 }], "slime_swarm").units[0];
    expect(fresh.skills.map((k) => k.name)).toEqual(["Slash"]);
    const won = applyRewards({ party: [{ id: "knight", xp: 0 }, { id: "archer", xp: 0 }] }, { result: "win", encounterId: "slime_swarm", units: [{ side: "party", id: "knight" }] });
    expect(won.party[0].jp).toBe(20);
    expect(won.party[1].jp).toBeUndefined();
  });
});

describe("tactics depth: height, facing, zones, AI types", () => {
  const setup = (ids, enc = "slime_swarm") => {
    const b = createBattle(party(ids), enc);
    b.order = [...ids.map((i) => `p:${i}`), ...b.units.filter((u) => u.side === "enemy").map((u) => u.uid)];
    b.turn = 0;
    return b;
  };
  const place = (b, uid, x, y) => Object.assign(getUnit(b, uid), { x, y });

  it("classifies front, side and back attacks from the target's facing", () => {
    const t = { x: 3, y: 3, side: "enemy", facing: [-1, 0] }; // faces west
    expect(flankOf({ x: 2, y: 3 }, t)).toBe("front");
    expect(flankOf({ x: 4, y: 3 }, t)).toBe("back");
    expect(flankOf({ x: 3, y: 1 }, t)).toBe("side");
    expect(flankOf({ x: 5, y: 4 }, t)).toBe("back");
  });

  it("back attacks and high ground hit harder, low ground weaker", () => {
    let b = setup(["knight"]);
    const k = getUnit(b, "p:knight");
    const e = getUnit(b, "e0");
    const slash = k.skills[0];
    Object.assign(k, { x: 2, y: 1 });
    Object.assign(e, { x: 3, y: 1 });
    const front = skillValue(k, slash, e, b);
    Object.assign(k, { x: 4, y: 1 });
    expect(skillValue(k, slash, e, b)).toBeGreaterThan(front); // behind a west-facing target
    Object.assign(k, { x: 2, y: 1 });
    b.heights = [[2, 1, 2]];
    expect(skillValue(k, slash, e, b)).toBeGreaterThan(front);
    b.heights = [[3, 1, 2]];
    expect(skillValue(k, slash, e, b)).toBeLessThan(front);
  });

  it("moving and attacking turn the unit", () => {
    let b = setup(["knight"]);
    place(b, "e0", 1, 1);
    place(b, "p:knight", 0, 1);
    b = act(b, 0, "e0");
    expect(getUnit(b, "p:knight").facing).toEqual([1, 0]);
    expect(getUnit(b, "e0").hp).toBeLessThan(26);
    let m = setup(["thief"]);
    m = moveUnit(m, 0, 3);
    expect(getUnit(m, "p:thief").facing).toEqual([0, 1]);
  });

  it("cliffs block movement beyond the jump height", () => {
    const b = setup(["thief"]);
    b.heights = [[1, 1, 1], [2, 1, 2], [0, 0, 2]];
    const tiles = reachable(b, "p:thief");
    expect(tiles.some(([x, y]) => x === 1 && y === 1)).toBe(true);
    expect(tiles.some(([x, y]) => x === 2 && y === 1)).toBe(true); // via the step
    expect(tiles.some(([x, y]) => x === 0 && y === 0)).toBe(false); // 2 above the start tile
  });

  it("harmful zones hurt and springs heal at turn start", () => {
    let b = setup(["knight"], "slime_swarm");
    b.zones = [[0, 1, "mire"], [1, 1, "spring"]];
    getUnit(b, "p:knight").hp = 20;
    const hp = 20;
    b = endTurn(b); // wraps around the order back to the knight
    while (activeUnit(b).side === "enemy") b = endTurn(b);
    expect(getUnit(b, "p:knight").hp).toBe(hp - 2);
    getUnit(b, "p:knight").x = 1;
    b = endTurn(b);
    while (activeUnit(b).side === "enemy") b = endTurn(b);
    expect(getUnit(b, "p:knight").hp).toBe(hp - 2 + 3);
  });

  it("snipers keep their distance while guardians hold position", () => {
    let b = setup(["knight"]);
    const archer = getUnit(b, "e0");
    Object.assign(archer, { id: "bandit_archer", ai: "sniper", skills: enemies.bandit_archer.skills, x: 5, y: 1, move: 3 });
    place(b, "p:knight", 2, 1);
    b.order = ["e0", "p:knight", "e1", "e2"];
    b.turn = 0;
    const out = aiTurn(b);
    const e = getUnit(out, "e0");
    expect(Math.abs(e.x - 2) + Math.abs(e.y - 1)).toBe(3); // max bow range, not adjacent

    const g = setup(["knight"]);
    const golem = getUnit(g, "e0");
    Object.assign(golem, { ai: "guardian", x: 7, y: 5, move: 2 });
    g.order = ["e0", "p:knight", "e1", "e2"];
    g.turn = 0;
    const held = aiTurn(g);
    expect([getUnit(held, "e0").x, getUnit(held, "e0").y]).toEqual([7, 5]);
  });

  it("encounter terrain is well-formed and every open tile can be reached", () => {
    for (const [id, enc] of Object.entries(encounters)) {
      const b = createBattle(party(["thief"]), id);
      for (const [x, y, h] of enc.heights ?? []) {
        expect(x < 8 && y < 6 && h >= 0, `${id} height`).toBe(true);
        expect(enc.walls.some(([wx, wy]) => wx === x && wy === y), `${id} height on wall`).toBe(false);
      }
      for (const [x, y, z] of enc.zones ?? []) {
        expect(["mire", "flame", "spring"], `${id} zone`).toContain(z);
        expect(b.units.some((u) => u.x === x && u.y === y), `${id} zone on a spawn`).toBe(false);
      }
      // Flood fill with the real climbing rule from the party spawn, ignoring units.
      const seen = new Set(["0,1"]);
      const q = [[0, 1]];
      while (q.length) {
        const [x, y] = q.shift();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= 8 || ny >= 6 || seen.has(`${nx},${ny}`)) continue;
          if (enc.walls.some(([wx, wy]) => wx === nx && wy === ny)) continue;
          if (Math.abs(heightAt(b, nx, ny) - heightAt(b, x, y)) > JUMP) continue;
          seen.add(`${nx},${ny}`);
          q.push([nx, ny]);
        }
      }
      expect(seen.size, id).toBe(48 - enc.walls.length);
    }
  });
});

describe("legendary powers in battle", () => {
  const foe = (b) => b.units.find((u) => u.side === "enemy");
  const strike = (fx, tweak = () => {}) => {
    let b = createBattle([{ id: "knight", xp: 0 }], "slime_swarm");
    b = structuredClone(b);
    const me = b.units.find((u) => u.side === "party");
    Object.assign(me, { x: 2, y: 2, fx });
    const t = foe(b);
    Object.assign(t, { x: 3, y: 2 });
    b.units.filter((u) => u.side === "enemy" && u !== t).forEach((u, i) => Object.assign(u, { x: 3, y: 3 - i * 3 || 3, hp: 99, maxHp: 99 }));
    tweak(b, me, t);
    b.order = [me.uid, ...b.order.filter((id) => id !== me.uid)];
    b.turn = 0;
    return { before: structuredClone(b), after: act(b, 0, t.uid, () => 1), t };
  };
  const hpLost = ({ before, after, t }) => before.units.find((u) => u.uid === t.uid).hp - after.units.find((u) => u.uid === t.uid).hp;

  it("execute hits low-health foes harder, rend weakens the target", () => {
    const plain = hpLost(strike({}, (b, me, t) => { t.hp = 5; t.maxHp = 100; }));
    const ex = strike({ execute: 1 }, (b, me, t) => { t.hp = 50; t.maxHp = 100; });
    const base = strike({}, (b, me, t) => { t.hp = 50; t.maxHp = 100; });
    expect(hpLost(ex)).toBe(hpLost(base));
    const low = strike({ execute: 1 }, (b, me, t) => { t.hp = 29; t.maxHp = 100; });
    const lowBase = strike({}, (b, me, t) => { t.hp = 29; t.maxHp = 100; });
    expect(hpLost(low)).toBeGreaterThan(hpLost(lowBase));
    expect(plain).toBeGreaterThan(0);
    const rend = strike({ rend: 1 });
    expect(rend.after.units.find((u) => u.uid === rend.t.uid).statuses.some((s) => s.kind === "def_down")).toBe(true);
  });

  it("bulwark reduces damage taken and tempest splashes adjacent foes", () => {
    const shielded = strike({}, (b, me, t) => { t.fx = { bulwark: 1 }; });
    const open = strike({});
    expect(hpLost(shielded)).toBeLessThan(hpLost(open));
    const storm = strike({ tempest: 1 }, (b, me, t) => {
      const other = b.units.find((u) => u.side === "enemy" && u !== t);
      Object.assign(other, { x: 3, y: 3 });
    });
    const adj = storm.after.units.filter((u) => u.side === "enemy" && u.uid !== storm.t.uid && u.x === 3 && u.y === 3);
    expect(adj.some((u) => u.hp < 99 && u.hp < (storm.before.units.find((x) => x.uid === u.uid).hp))).toBe(true);
  });
});
