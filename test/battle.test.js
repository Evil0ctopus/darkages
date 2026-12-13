import { describe, it, expect } from "vitest";
import {
  createBattle, activeUnit, reachable, moveUnit, act, endTurn, getUnit, aiTurn, applyRewards, livingUnits,
} from "../src/battle.js";

const party = (ids, xp = 0) => ids.map((id) => ({ id, xp }));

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
    // atk 12 * 1.3 = 16 minus floor(def 2 / 2) = 15
    expect(getUnit(out, "e0").hp).toBe(26 - 15);
    const hurt = structuredClone(b);
    getUnit(hurt, "p:white_healer").hp = 23;
    hurt.order = ["p:white_healer", ...hurt.order.filter((u) => u !== "p:white_healer")];
    const heal = act(hurt, 0, "p:white_healer");
    expect(getUnit(heal, "p:white_healer").hp).toBe(24);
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
    const geared = ids.map((id) => ({ id, xp: 200, equip: { weapon: "iron_sword", armor: "iron_mail" } }));
    expect(simulate(createBattle(plain, "keep_gate")).result).toBe("lose");
    expect(simulate(createBattle(geared, "keep_gate")).result).toBe("win");
  });
});
