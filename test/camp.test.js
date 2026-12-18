import { describe, expect, it } from "vitest";
import {
  campCandidate, campPlacementError, campTarget, placeCampObject, removeCampObject, validCampObjects,
  renameChest, transferChestItem,
} from "../src/camp.js";
import { canStand, movePreview, previewMap, previewPosition } from "../src/worldPreview.js";

const position = { map: "camp", x: 1800, y: 1000, facing: "up" };
const inventory = { oak_log: 8, herb: 2 };

describe("camp building", () => {
  it("places and moves an object without charging twice, then refunds its original cost", () => {
    const candidate = campCandidate(position, "tent");
    expect(campCandidate({ ...position, facing: "left" }, "tent")).toMatchObject({ x: 35, y: 20 });
    const placed = placeCampObject(position, candidate, [], inventory);
    expect(placed.inventory).toEqual({ oak_log: 3, herb: 2 });
    expect(placed.objects).toEqual([{ id: 1, kind: "tent", x: 37, y: 19 }]);
    expect(campTarget(position, placed.objects)).toEqual(placed.objects[0]);
    expect(validCampObjects(placed.objects)).toBe(true);

    const nextPosition = { ...position, x: 1944 };
    const moved = placeCampObject(nextPosition, campCandidate(nextPosition, "tent"), placed.objects, placed.inventory, 1);
    expect(moved.inventory).toEqual(placed.inventory);
    expect(moved.objects).toEqual([{ id: 1, kind: "tent", x: 40, y: 19 }]);
    const removed = removeCampObject(moved.objects[0], moved.objects, moved.inventory);
    expect(removed).toEqual({ objects: [], inventory });
    expect(removeCampObject(moved.objects[0], removed.objects, removed.inventory)).toHaveProperty("error");
  });

  it("rejects unavailable materials, overlapping scenery, paths, objects and player positions", () => {
    const candidate = campCandidate(position, "tent");
    expect(placeCampObject(position, candidate, [], { oak_log: 4 })).toHaveProperty("error", "Not enough materials.");
    expect(campPlacementError(position, { ...candidate, x: 8, y: 7 }, [], inventory)).toMatch(/occupied|reserved/);
    expect(campPlacementError(position, { ...candidate, x: 12, y: 4 }, [], inventory)).toMatch(/occupied|reserved/);
    const first = placeCampObject(position, candidate, [], inventory);
    expect(campPlacementError(position, candidate, first.objects, inventory)).toMatch(/Another object/);
    expect(campPlacementError(position, { ...candidate, x: 37, y: 20 }, [], inventory)).toMatch(/player/);
    expect(campPlacementError({ ...position, map: "forest" }, candidate, [], inventory)).toMatch(/camp clearing/);
  });

  it("blocks movement through placed objects and recovers positions inside them", () => {
    const object = placeCampObject(position, campCandidate(position, "tent"), [], inventory).objects;
    expect(canStand(1800, 930, previewMap.maps.camp, {}, "camp", object)).toBe(false);
    expect(previewPosition({ ...position, y: 930 }, {}, object).recovered).toBe(true);
    let walking = position;
    for (let i = 0; i < 10; i++) walking = movePreview(walking, { x: 0, y: -1 }, 100, {}, object);
    expect(walking.y).toBeGreaterThanOrEqual(970);
  });

  it("rejects invalid saved objects and inaccessible layouts", () => {
    expect(validCampObjects([{ id: 1, kind: "__proto__", x: 37, y: 19 }])).toBe(false);
    expect(validCampObjects([{ id: 1, kind: "tent", x: 8, y: 7 }])).toBe(false);
    const valid = [{ id: 1, kind: "campfire", x: 37, y: 19 }];
    expect(validCampObjects([...valid, { ...valid[0], x: 40 }])).toBe(false);
    const surrounded = [[37, 19], [36, 19], [38, 19], [37, 18], [37, 20]]
      .map(([x, y], index) => ({ id: index + 1, kind: "campfire", x, y }));
    expect(validCampObjects(surrounded)).toBe(false);
    const ring = [];
    for (let y = 9; y <= 13; y++) {
      for (let x = 24; x <= 28; x++) {
        if (x === 24 || x === 28 || y === 9 || y === 13) {
          ring.push({ id: ring.length + 1, kind: "campfire", x, y });
        }
      }
    }
    expect(validCampObjects(ring.filter((item) => item.x !== 26 || item.y !== 9))).toBe(true);
    expect(validCampObjects(ring)).toBe(false);
    expect(placeCampObject(position, { kind: "tent", x: 40, y: 19 }, valid, inventory, 99))
      .toHaveProperty("error", "That object is no longer available.");
  });

  it("places free chests, preserves their contents while moving, and prevents dismantling until empty", () => {
    const placed = placeCampObject(position, campCandidate(position, "chest"), [], inventory);
    expect(placed.inventory).toEqual(inventory);
    expect(placed.objects[0]).toMatchObject({ kind: "chest", name: "Chest", items: {} });
    const renamed = renameChest(placed.objects, 1, "  Herbs  ");
    const stored = transferChestItem(renamed.objects, placed.inventory, 1, "herb", 2, "deposit");
    const nextPosition = { ...position, x: 1944 };
    const moved = placeCampObject(nextPosition, campCandidate(nextPosition, "chest"), stored.objects, stored.inventory, 1);
    expect(moved.objects[0]).toMatchObject({ name: "Herbs", items: { herb: 2 } });
    expect(removeCampObject(moved.objects[0], moved.objects, moved.inventory).error).toMatch(/Empty/);
    const withdrawn = transferChestItem(moved.objects, moved.inventory, 1, "herb", 2, "withdraw");
    expect(withdrawn.inventory).toEqual(inventory);
    expect(removeCampObject(withdrawn.objects[0], withdrawn.objects, withdrawn.inventory).objects).toEqual([]);
  });

  it("rejects invalid chest operations and malformed stored contents", () => {
    const objects = placeCampObject(position, campCandidate(position, "chest"), [], inventory).objects;
    expect(renameChest(objects, 1, "  ").error).toMatch(/name/);
    expect(renameChest(objects, 2, "Test").error).toMatch(/no longer/);
    for (const [item, count, direction] of [["herb", 0, "deposit"], ["herb", 1.5, "deposit"],
      ["herb", 3, "deposit"], ["__proto__", 1, "deposit"], ["herb", 1, "other"]]) {
      expect(transferChestItem(objects, inventory, 1, item, count, direction)).toHaveProperty("error");
    }
    const fullBackpack = [{ ...objects[0], items: { herb: 1 } }];
    expect(transferChestItem(fullBackpack, { herb: Number.MAX_SAFE_INTEGER }, 1, "herb", 1, "withdraw"))
      .toHaveProperty("error", "That item cannot hold more.");
    expect(validCampObjects([{ ...objects[0], items: { herb: -1 } }])).toBe(false);
    expect(validCampObjects([{ ...objects[0], items: null }])).toBe(false);
    expect(validCampObjects([{ ...objects[0], name: "" }])).toBe(false);
    expect(validCampObjects([{ ...objects[0], items: JSON.parse('{"__proto__":1}') }])).toBe(false);
  });
});
