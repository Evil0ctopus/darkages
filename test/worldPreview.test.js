import { describe, expect, it } from "vitest";
import {
  previewMap, previewSpawn, previewPosition, movePreview, transitionPreview, advancePreviewAction, canStand,
  previewAction, previewTarget, previewAssetUrl, previewWalkFrame, previewPaths, previewPondContour,
  previewFishingTarget, previewWaterInset, hitPreviewResource, previewResourceStatus, pruneRegrownResources, validPreviewResources,
} from "../src/worldPreview.js";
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

  it("matches pond collision to the visible shore instead of blocking empty corners", () => {
    const camp = previewMap.maps.camp;
    const pond = camp.obstacles.find((obstacle) => obstacle.kind === "pond");
    const top = previewPondContour(pond)[72];
    expect(canStand((pond.x + pond.width / 2) * 48, (pond.y + pond.height / 2) * 48, camp)).toBe(false);
    expect(canStand(pond.x * 48 + 5, pond.y * 48 + 5, camp)).toBe(true);
    expect(canStand(top.x, top.y - 5, camp)).toBe(false);
    expect(canStand(top.x, top.y - 20, camp)).toBe(true);
  });

  it("only casts along a facing that reaches pond water within the equipped rod range", () => {
    const position = { map: "camp", x: 1128, y: 930, facing: "down" };
    expect(previewFishingTarget(position)).toMatchObject({ pond: { kind: "pond" }, x: 1128 });
    expect(previewFishingTarget({ ...position, facing: "up" })).toBeNull();
    expect(previewFishingTarget({ ...position, y: 850 }, 100)).toBeNull();
    expect(() => previewFishingTarget({ ...position, map: "unknown" })).toThrow("Unknown world map");
  });

  it("places short and long casts within visible water from every shore", () => {
    const pond = previewMap.maps.camp.obstacles.find((obstacle) => obstacle.kind === "pond");
    const contour = previewPondContour(pond);
    const inside = (point, polygon) => polygon.reduce((result, a, i) => {
      const b = polygon[(i + 1) % polygon.length];
      return (a.y > point.y) !== (b.y > point.y) &&
        point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x ? !result : result;
    }, false);
    for (const [index, dx, dy, facing] of [
      [72, 0, -1, "down"], [24, 0, 1, "up"], [48, -1, 0, "right"], [0, 1, 0, "left"],
    ]) {
      const edge = contour[index];
      const position = { map: "camp", x: edge.x + dx * 20, y: edge.y + dy * 20, facing };
      const short = previewFishingTarget(position, 240, 0);
      const long = previewFishingTarget(position, 240, 1);
      expect(short).not.toBeNull();
      expect(long.distance).toBeGreaterThan(short.distance);
      expect(inside(short, previewPondContour(pond, previewWaterInset + 20))).toBe(true);
      expect(inside(long, previewPondContour(pond, previewWaterInset + 20))).toBe(true);
    }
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

  it("accepts only compatible targets inside the exact tool range, without moving the player", () => {
    const position = { map: "camp", x: 448, y: 360, facing: "down" };
    const original = { ...position };
    expect(previewTarget(position, "axe").id).toBe("practice-tree");
    expect(previewAction(position, "axe").kind).toBe("chop");
    expect(position).toEqual(original);
    expect(previewAction({ ...position, x: 447.999 }, "axe")).toBeNull();
    expect(previewAction(position, "sword")).toBeNull();
    expect(previewAction({ ...position, x: 470, y: 504 }, "axe")).toBeNull();
    expect(previewAction({ ...position, x: 470, y: 504 }, "sword").target.id).toBe("practice-dummy");
    expect(previewAction(previewSpawn(), "axe")).toBeNull();
    expect(() => previewAction(position, "__proto__")).toThrow("Unknown preview tool");
  });

  it("awards one log per contact, persists damage and regrows a depleted tree after ten minutes", () => {
    const tree = previewMap.maps.camp.obstacles.find((obstacle) => obstacle.id === "practice-tree");
    const start = { map: "camp", x: 448, y: 360, facing: "right" };
    let resources = {};
    for (const remaining of [2, 1, 0]) {
      const target = previewTarget(start, "axe", resources, 1000);
      expect(target).toEqual(tree);
      const hit = hitPreviewResource(resources, "camp", target, 1000);
      expect(hit.accepted).toBe(true);
      expect(hit.reward).toEqual({ items: { oak_log: 1 }, skill: "woodcutting", xp: 1 });
      expect(hit.status).toMatchObject({ hitsRemaining: remaining });
      resources = hit.resources;
    }
    expect(validPreviewResources(resources)).toBe(true);
    expect(previewResourceStatus(resources, "camp", tree, 1000)).toMatchObject({
      hitsRemaining: 0, regrowsAt: 601000, depleted: true,
    });
    expect(previewTarget(start, "axe", resources, 1000)).toEqual(tree);
    expect(previewTarget(start, "axe", resources, 601000)).toEqual(tree);
    expect(pruneRegrownResources(resources, "camp", 601000)).toEqual({});
    expect(validPreviewResources({ camp: { bad: { hitsRemaining: -1, regrowsAt: 1 } } })).toBe(false);
    expect(validPreviewResources({ camp: { "pine:12:4": { hitsRemaining: 2, regrowsAt: 0 } } })).toBe(true);
    expect(validPreviewResources({ camp: { "pine:12:4": { hitsRemaining: 2, regrowsAt: 1 } } })).toBe(false);
  });

  it("removes a stump without extra rewards, collision, or future regrowth", () => {
    const tree = previewMap.maps.camp.obstacles.find((obstacle) => obstacle.id === "practice-tree");
    const position = { map: "camp", x: 448, y: 360, facing: "right" };
    const depleted = { camp: { "practice-tree": { hitsRemaining: 0, regrowsAt: 601000 } } };
    expect(previewTarget(position, "axe", depleted, 1000)).toEqual(tree);
    const removed = hitPreviewResource(depleted, "camp", tree, 1000);
    expect(removed).toMatchObject({ accepted: true, reward: null, status: { depleted: true, removed: true } });
    expect(validPreviewResources(removed.resources)).toBe(true);
    expect(previewResourceStatus(removed.resources, "camp", tree, 999999999)).toMatchObject({ removed: true, depleted: true });
    expect(pruneRegrownResources(removed.resources, "camp", 999999999)).toEqual(removed.resources);
    expect(previewTarget(position, "axe", removed.resources, 999999999)).toBeNull();
    expect(hitPreviewResource(removed.resources, "camp", tree, 999999999).accepted).toBe(false);
    const inside = { ...position, x: (tree.x + 0.5) * 48, y: (tree.y + 0.5) * 48 };
    expect(previewPosition(inside).recovered).toBe(true);
    expect(previewPosition(inside, removed.resources)).toEqual({ position: inside, recovered: false });
    const nearTree = { ...position, x: 469 };
    expect(movePreview(nearTree, { x: 1, y: 0 }, 100, removed.resources).x).toBeGreaterThan(
      movePreview(nearTree, { x: 1, y: 0 }, 100, depleted).x,
    );
    expect(validPreviewResources({ camp: { "herb-camp-1": { hitsRemaining: 0, regrowsAt: 0, removed: true } } })).toBe(false);
    expect(validPreviewResources({ camp: { "practice-tree": { hitsRemaining: 1, regrowsAt: 0, removed: true } } })).toBe(false);
  });

  it("forages a reachable herb pickup once and restores it after ten minutes", () => {
    const patch = previewMap.maps.camp.foraging[0];
    const position = { map: "camp", x: patch.x * 48 - 16, y: (patch.y + 0.5) * 48, facing: "right" };
    expect(previewAction(position, "forage").target).toEqual(patch);
    let resources = {};
    const picked = hitPreviewResource(resources, "camp", patch, 1000, () => 1);
    expect(picked).toMatchObject({
      accepted: true,
      status: { hitsRemaining: 0, regrowsAt: 601000, depleted: true },
      reward: { items: { herb: 1 }, skill: "foraging", xp: 9 },
    });
    resources = picked.resources;
    expect(validPreviewResources(resources)).toBe(true);
    expect(previewTarget(position, "forage", resources, 1000)).toBeNull();
    expect(hitPreviewResource(resources, "camp", patch, 1000).accepted).toBe(false);
    expect(previewTarget(position, "forage", resources, 601000)).toEqual(patch);
    expect(pruneRegrownResources(resources, "camp", 601000)).toEqual({});
    expect(validPreviewResources({ camp: { "herb-camp-1": { hitsRemaining: 0, regrowsAt: 0 } } })).toBe(false);
  });

  it("can find bait when foraging without duplicating depleted rewards", () => {
    const patch = previewMap.maps.camp.foraging[0];
    const picked = hitPreviewResource({}, "camp", patch, 1000, () => 0);
    expect(picked.reward.items).toEqual({ herb: 1, basic_bait: 1 });
    expect(hitPreviewResource(picked.resources, "camp", patch, 1000, () => 0).accepted).toBe(false);
  });

  it("faces the herb patch from each side when foraging", () => {
    const patch = previewMap.maps.camp.foraging[0];
    const x = (patch.x + 0.5) * 48;
    const y = (patch.y + 0.5) * 48;
    for (const [dx, dy, facing] of [
      [-32, 0, "right"], [32, 0, "left"], [0, -32, "down"], [0, 32, "up"],
    ]) {
      const action = previewAction({ map: "camp", x: x + dx, y: y + dy, facing: "down" }, "forage");
      expect(action.target).toEqual(patch);
      expect(action.facing).toBe(facing);
      expect(action.clip.sequence).toEqual(previewMap.tools.forage.clip.sequences[facing]);
    }
  });

  it("auto-faces reachable targets from each side and emits one contact per swing", () => {
    for (const [tool, y, baseRow] of [["axe", 360, 0], ["sword", 504, 4]]) {
      for (const [x, py, facing, row] of [
        [470, y, "right", 2], [538, y, "left", 1],
        [504, y - 34, "down", 0], [504, y + 34, "up", 3],
      ]) {
        const position = { map: "camp", x, y: py, facing: "down" };
        expect(previewPosition(position).recovered).toBe(false);
        const { clip, facing: actualFacing } = previewAction(position, tool);
        expect(actualFacing).toBe(facing);
        expect(clip.row).toBe(baseRow + row);
        const events = [];
        let step = { elapsed: 0 };
        for (let i = 0; i < 10; i++) {
          step = advancePreviewAction(step.elapsed, 100, clip);
          events.push(...step.events);
          expect(clip.sequence[step.frame]).toBeGreaterThanOrEqual(0);
          expect(clip.sequence[step.frame]).toBeLessThan(6);
        }
        expect(step.done).toBe(true);
        expect(events).toEqual(["contact"]);
      }
    }
  });

  it("versions artwork URLs without breaking deployment base paths", () => {
    expect(previewAssetUrl("knight-walk", "/darkages/")).toMatch(/^\/darkages\/world\/knight-walk\.png\?v=[a-f0-9]{16}$/);
    expect(() => previewAssetUrl("__proto__", "/")).toThrow("Unknown world artwork");
  });

  it("ties eight walking poses to distance rather than continuing to step at a wall", () => {
    const stride = previewMap.walk.stride;
    expect(Array.from({ length: 8 }, (_, frame) => previewWalkFrame(frame * stride / 8))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(previewWalkFrame(stride)).toBe(0);
    const atWall = { map: "camp", x: 470, y: 360, facing: "right" };
    const blocked = movePreview(atWall, { x: 1, y: 0 }, 100);
    expect(previewWalkFrame(Math.hypot(blocked.x - atWall.x, blocked.y - atWall.y))).toBe(0);
  });

  it("uses ragged path edges only on exposed boundaries, not across path junctions", () => {
    const map = { columns: 5, rows: 5, paths: [
      { x: 0, y: 2, width: 5, height: 1 }, { x: 2, y: 0, width: 1, height: 5 },
    ] };
    const paths = previewPaths(map);
    expect(paths[0][0]).toBe(-1);
    expect(paths[2][2]).toBe(0);
    expect(paths[2][1]).toBe(1 | 4);
    expect(paths[0][2]).toBe(1 | 2 | 8);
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
