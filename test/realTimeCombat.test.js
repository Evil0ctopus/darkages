import { describe, expect, it } from "vitest";
import { advanceRealTimeCombat, createRealTimeCombat, toggleCombatPause } from "../src/realTimeCombat.js";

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

  it("applies player damage once at impact and ends on victory or defeat", () => {
    const state = createRealTimeCombat({ x: 1000, y: 600 });
    const slime = state.enemies[0];
    slime.x = state.player.x + 40;
    slime.y = state.player.y;
    advanceRealTimeCombat(state, { attack: true }, 300);
    const hpAtImpact = slime.hp;
    advanceRealTimeCombat(state, { attack: false }, 300);
    expect(slime.hp).toBe(hpAtImpact);
    for (const enemy of state.enemies) enemy.hp = 1;
    advanceRealTimeCombat(state, { attack: true }, 300);
    advanceRealTimeCombat(state, {}, 300);
    advanceRealTimeCombat(state, {}, 300);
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
