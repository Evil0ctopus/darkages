import { describe, it, expect } from "vitest";
import classes from "../data/classes.json";
import enemies from "../data/enemies.json";
import { createBattle, battlePath, reachable, activeUnit, getUnit, endTurn } from "../src/battle.js";
import { aiTurn } from "../src/battleAi.js";
import { skillVisual, effectSvg } from "../src/battleAnimation.js";

describe("battle presentation", () => {
  it("uses the chosen skill, not the caster's primary job, to select an effect", () => {
    expect(skillVisual({ name: "Slash", type: "attack", range: 1 })).toBe("slash");
    expect(skillVisual({ name: "Aimed Shot", type: "attack", range: 4 })).toBe("arrow");
    expect(skillVisual({ name: "Fire", type: "attack", magic: true, range: 3 })).toBe("fire");
    expect(skillVisual({ name: "Frost Breath", type: "attack", magic: true, range: 4 })).toBe("ice");
    expect(skillVisual({ name: "Mend", type: "heal", range: 3 })).toBe("heal");
    expect(skillVisual({ name: "Guard Up", type: "buff", range: 0 })).toBe("buff");
    expect(skillVisual({ name: "Weaken", type: "debuff", range: 3 })).toBe("curse");
  });

  it("covers every existing player and enemy skill with known geometry", () => {
    for (const unit of [...classes, ...Object.values(enemies)]) {
      for (const skill of unit.skills) {
        expect(effectSvg(skillVisual(skill))).toMatch(/^<svg.*(?:path|circle)/);
      }
    }
  });

  it("traces movement over reachable tiles without cutting through walls or occupants", () => {
    const b = createBattle([{ id: "thief", xp: 0 }], "slime_swarm");
    const actor = activeUnit(b);
    for (const [x, y] of reachable(b, actor.uid)) {
      const path = battlePath(b, actor.uid, x, y);
      expect(path[0]).toEqual([actor.x, actor.y]);
      expect(path.at(-1)).toEqual([x, y]);
      expect(path.length - 1).toBeLessThanOrEqual(actor.move);
      path.slice(1).forEach(([px, py], i) => {
        expect(Math.abs(px - path[i][0]) + Math.abs(py - path[i][1])).toBe(1);
        expect(b.walls).not.toContainEqual([px, py]);
      });
    }
    expect(battlePath(b, actor.uid, 3, 2)).toEqual([]);
  });

  it("records an enemy's move, chosen attack and turn end without changing its outcome", () => {
    let b = createBattle([{ id: "knight", xp: 0 }], "slime_swarm");
    b = endTurn(b);
    const actor = activeUnit(b);
    const hero = getUnit(b, "p:knight");
    actor.x = hero.x + 2;
    actor.y = hero.y;
    const steps = [];
    const result = aiTurn(b, (state, event) => steps.push({ state, event }));
    expect(result).toEqual(aiTurn(b));
    expect(steps.map((s) => s.event.type)).toEqual(["move", "skill", "turn"]);
    expect(steps[1].event.uid).toBe(actor.uid);
    expect(steps[1].event.targetUid).toBe(hero.uid);
    expect(steps[1].event.skill.name).toBe("Toxic Splat");
    expect(getUnit(steps[0].state, hero.uid).hp).toBe(hero.hp);
    expect(getUnit(steps[1].state, hero.uid).hp).toBeLessThan(hero.hp);
    expect(steps.at(-1).state).toBe(result);
  });
});
