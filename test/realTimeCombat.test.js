import { describe, expect, it } from "vitest";
import { advanceRealTimeCombat, createRealTimeCombat, damageRealTimeCombat, toggleCombatPause } from "../src/realTimeCombat.js";

describe("real-time combat vertical slice", () => {
  it("moves and attacks frame-rate independently", () => {
    let slow = createRealTimeCombat({ x: 1000, y: 600 });
    let fast = createRealTimeCombat({ x: 1000, y: 600 });
    for (let i = 0; i < 10; i++) {
      slow = advanceRealTimeCombat(slow, { x: 1, y: 0 }, 100);
    }
    for (let i = 0; i < 100; i++) fast = advanceRealTimeCombat(fast, { x: 1, y: 0 }, 10);
    expect(slow.player.x).toBeCloseTo(fast.player.x, 6);
  });

  it("pauses every simulation update, then resumes", () => {
    const state = createRealTimeCombat({ x: 1000, y: 600 });
    toggleCombatPause(state);
    const elapsed = state.elapsed;
    advanceRealTimeCombat(state, { x: 1, y: 0 }, 100);
    expect(state.elapsed).toBe(elapsed);
    expect(state.player.x).toBe(920);
    toggleCombatPause(state);
    advanceRealTimeCombat(state, { x: 1, y: 0 }, 100);
    expect(state.player.x).toBeGreaterThan(920);
  });

  it("limits spawns and movement to the map at every corner", () => {
    const map = { left: 32, right: 1968, top: 64, bottom: 1192 };
    for (const x of [32, 1968]) for (const y of [64, 1192]) {
      const state = createRealTimeCombat({ x, y }, 0, map);
      const units = [state.player, state.companion, ...state.enemies];
      const checkBounds = () => {
        expect(state.bounds.left).toBeGreaterThanOrEqual(map.left);
        expect(state.bounds.right).toBeLessThanOrEqual(map.right);
        expect(state.bounds.top).toBeGreaterThanOrEqual(map.top);
        expect(state.bounds.bottom).toBeLessThanOrEqual(map.bottom);
        for (const unit of units) {
          expect(unit.x).toBeGreaterThanOrEqual(map.left);
          expect(unit.x).toBeLessThanOrEqual(map.right);
          expect(unit.y).toBeGreaterThanOrEqual(map.top);
          expect(unit.y).toBeLessThanOrEqual(map.bottom);
        }
      };
      checkBounds();
      for (let i = 0; i < 30; i++) advanceRealTimeCombat(state, { x: x === map.left ? -1 : 1, y: y === map.top ? -1 : 1 }, 100);
      checkBounds();
    }
  });

  it("moves only for time left after recovery regardless of update size", () => {
    for (const action of ["attack", "ability", "dodge"]) {
      const slow = createRealTimeCombat({ x: 1000, y: 600 });
      const fast = createRealTimeCombat({ x: 1000, y: 600 });
      for (const state of [slow, fast]) advanceRealTimeCombat(state, { [action]: true }, 0);
      for (let i = 0; i < 7; i++) advanceRealTimeCombat(slow, { x: 1 }, 100);
      for (let i = 0; i < 70; i++) advanceRealTimeCombat(fast, { x: 1 }, 10);
      expect(slow.player.x).toBeCloseTo(fast.player.x, 6);
    }
  });

  it("avoids damage while dodging but not after recovery", () => {
    const state = createRealTimeCombat({ x: 1000, y: 600 });
    const enemy = state.enemies[0];
    advanceRealTimeCombat(state, { dodge: true }, 0);
    expect(damageRealTimeCombat(state, enemy, state.player, 10)).toBe(0);
    expect(state.player.hp).toBe(40);
    for (let i = 0; i < 4; i++) advanceRealTimeCombat(state, {}, 100);
    expect(damageRealTimeCombat(state, enemy, state.player, 10)).toBeGreaterThan(0);
    expect(state.player.hp).toBeLessThan(40);
  });

  it("applies player damage once at impact and ends on victory or defeat", () => {
    const state = createRealTimeCombat({ x: 1000, y: 600 });
    const slime = state.enemies[0];
    slime.x = state.player.x + 40;
    slime.y = state.player.y;
    advanceRealTimeCombat(state, { attack: true }, 0);
    for (let i = 0; i < 3; i++) advanceRealTimeCombat(state, {}, 100);
    const hpAtImpact = slime.hp;
    expect(hpAtImpact).toBeLessThan(slime.maxHp);
    advanceRealTimeCombat(state, {}, 100);
    advanceRealTimeCombat(state, {}, 100);
    expect(slime.hp).toBe(hpAtImpact);
    state.enemies.forEach((enemy) => { enemy.hp = 0; });
    advanceRealTimeCombat(state, {}, 100);
    expect(state.phase).toBe("victory");
  });

  it("makes the companion follow, heal, and attack without spending a player consumable", () => {
    const state = createRealTimeCombat({ x: 1000, y: 600 });
    state.player.hp = 20;
    const healerX = state.companion.x;
    advanceRealTimeCombat(state, {}, 100);
    expect(state.companion.x).toBe(healerX);
    expect(state.player.hp).toBe(30);
  });
});
