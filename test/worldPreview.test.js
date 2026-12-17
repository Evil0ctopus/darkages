import { describe, expect, it } from "vitest";
import { previewMap, previewSpawn, previewPosition, movePreview, advancePreviewAction, canStand } from "../src/worldPreview.js";
import { advance } from "../src/time.js";

describe("scrolling world simulation", () => {
  it("moves consistently across frame rates and normalizes diagonal speed", () => {
    const start = previewSpawn();
    const run = (dt, input) => {
      let position = start;
      for (let time = 0; time < 1000; time += dt) position = movePreview(position, input, dt);
      return position;
    };
    const slow = run(100, { x: 0, y: 1 });
    const fast = run(10, { x: 0, y: 1 });
    expect(slow.y).toBeCloseTo(fast.y, 6);
    expect(slow.y - start.y).toBeCloseTo(previewMap.speed);
    const diagonal = run(10, { x: -1, y: 1 });
    expect(Math.hypot(diagonal.x - start.x, diagonal.y - start.y)).toBeCloseTo(previewMap.speed);
  });

  it("blocks obstacles and world edges without tunneling, and ignores background catchup", () => {
    let position = previewSpawn();
    for (let i = 0; i < 30; i++) position = movePreview(position, { x: 1, y: 0 }, 100);
    expect(position.x).toBeLessThanOrEqual(10 * previewMap.tileSize - previewMap.radius);
    expect(position.x).toBeGreaterThan(460);
    expect(canStand(position.x, position.y)).toBe(true);
    expect(movePreview({ ...position, x: previewMap.radius }, { x: -1, y: 0 }, 100).x).toBe(previewMap.radius);
    expect(movePreview(previewSpawn(), { x: 0, y: 1 }, 60000).y - previewSpawn().y).toBeCloseTo(19.2);
  });

  it("reports invalid saved positions for explicit recovery without accepting embedded state", () => {
    for (const saved of [
      { ...previewSpawn(), x: Infinity }, { ...previewSpawn(), x: -1 },
      { ...previewSpawn(), map: "unknown" }, { ...previewSpawn(), facing: "bad" },
      { ...previewSpawn(), x: 500, y: 350 },
    ]) {
      expect(previewPosition(saved)).toEqual({ position: previewSpawn(), recovered: true });
    }
    expect(previewPosition(null).recovered).toBe(false);
    expect(previewPosition({ ...previewSpawn(), gold: 999 }).position).not.toHaveProperty("gold");
  });

  it("fires contact once, supports zero-time pause and cancels by discarding the action", () => {
    const before = advancePreviewAction(0, 350);
    expect(before.events).toEqual([]);
    expect(advancePreviewAction(before.elapsed, 0).elapsed).toBe(350);
    const contact = advancePreviewAction(before.elapsed, 100);
    expect(contact.events).toEqual(["contact"]);
    expect(advancePreviewAction(contact.elapsed, 500)).toMatchObject({ done: true, events: [] });
    expect(advancePreviewAction(0, 100).events).toEqual([]);
  });

  it("does not participate in legacy reward or travel advancement", () => {
    const state = {
      location: "harbor", speed: 1, lastTick: 0, worldPreview: previewSpawn(),
      travel: { to: "forest", elapsed: 0, duration: 30000 },
    };
    const next = advance(state, 30000);
    expect(next.location).toBe("forest");
    expect(next.worldPreview).toEqual(state.worldPreview);
    expect(next.inventory).toBeUndefined();
  });
});
