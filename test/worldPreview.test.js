import { describe, expect, it } from "vitest";
import { previewMap, previewSpawn, previewPosition, movePreview, transitionPreview, advancePreviewAction, canStand } from "../src/worldPreview.js";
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
      { ...previewSpawn(), map: "unknown" }, { ...previewSpawn(), map: "__proto__" }, { ...previewSpawn(), facing: "bad" },
      { ...previewSpawn(), x: 500, y: 360 },
    ]) {
      expect(previewPosition(saved)).toEqual({ position: previewSpawn(), recovered: true });
    }
    expect(previewPosition(null).recovered).toBe(false);
    expect(previewPosition({ ...previewSpawn(), gold: 999 }).position).not.toHaveProperty("gold");
  });

  it("blocks the new camp props and explicitly recovers a position they now occupy", () => {
    const camp = previewMap.maps.camp;
    for (const kind of ["tent", "campfire", "signpost"]) {
      const prop = camp.obstacles.find((obstacle) => obstacle.kind === kind);
      const x = (prop.x + prop.width / 2) * previewMap.tileSize;
      const y = (prop.y + prop.height / 2) * previewMap.tileSize;
      expect(canStand(x, y, camp)).toBe(false);
      expect(previewPosition({ map: "camp", x, y, facing: "down" })).toEqual({
        position: previewSpawn(), recovered: true,
      });
    }
  });

  it("transitions in both directions into safe, non-triggering positions", () => {
    const campExit = { map: "camp", x: 2800, y: 360, facing: "right" };
    const forest = transitionPreview(campExit);
    expect(forest).toEqual({ map: "forest", x: 120, y: 360, facing: "right" });
    expect(previewPosition(forest).recovered).toBe(false);
    expect(transitionPreview(forest)).toBe(forest);
    const camp = transitionPreview({ ...forest, x: 60, facing: "left" });
    expect(camp).toEqual({ map: "camp", x: 2760, y: 360, facing: "left" });
    expect(previewPosition(camp).recovered).toBe(false);
    expect(transitionPreview(camp)).toBe(camp);
  });

  it("keeps every exit accessible, with safe arrivals and a large forest", () => {
    const tile = previewMap.tileSize;
    expect(previewMap.maps.forest.columns * tile).toBeGreaterThanOrEqual(3 * 1365);
    expect(previewMap.maps.forest.rows * tile).toBeGreaterThanOrEqual(3 * 701);
    for (const [id, map] of Object.entries(previewMap.maps)) {
      const start = [Math.floor(map.spawn.x / tile), Math.floor(map.spawn.y / tile)];
      const queue = [start];
      const visited = new Set([start.join(",")]);
      for (let i = 0; i < queue.length; i++) {
        const [x, y] = queue[i];
        for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
          const a = x + dx;
          const b = y + dy;
          const key = [a, b].join(",");
          if (!visited.has(key) && canStand((a + 0.5) * tile, (b + 0.5) * tile, map)) {
            visited.add(key);
            queue.push([a, b]);
          }
        }
      }
      for (const exit of map.exits) {
        expect(visited.has([Math.floor(exit.x), Math.floor(exit.y)].join(",")), `${id} exit`).toBe(true);
        const arrival = { map: exit.to, ...exit.arrival };
        expect(previewPosition(arrival).recovered).toBe(false);
        expect(transitionPreview(arrival)).toBe(arrival);
      }
    }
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
