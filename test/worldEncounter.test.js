import { describe, expect, it } from "vitest";
import { FOREST_SLIME, advanceRoamingSlime, createRoamingSlime, finishWorldEncounter, slimeContact } from "../src/worldEncounter.js";
import { canStand, previewMap } from "../src/worldPreview.js";

describe("forest encounter", () => {
  it("chooses varying directions and moves freely in two dimensions", () => {
    const values = [0, 0, 0.25, 0];
    let index = 0;
    const random = () => values[index++ % values.length];
    const start = createRoamingSlime(random);
    let slime = start;
    for (let i = 0; i < 32; i++) slime = advanceRoamingSlime(slime, 100, {}, random);
    expect(slime.x).toBeGreaterThan(start.x);
    expect(slime.y).toBeGreaterThan(start.y);
    expect(canStand(slime.x, slime.y, previewMap.maps.forest, {}, "forest")).toBe(true);
    expect(advanceRoamingSlime(slime, 0, {}, random)).toBe(slime);
  });

  it("stays away from the camp exit and cannot pass through forest obstacles", () => {
    const base = { x: FOREST_SLIME.minX, y: 360, dx: -1, dy: 0, remainingMs: 1000 };
    expect(advanceRoamingSlime(base, 100, {})).toMatchObject({ x: base.x, y: base.y, remainingMs: 0 });
    const nearTree = { x: 1140, y: 552, dx: 1, dy: 0, remainingMs: 1000 };
    expect(advanceRoamingSlime(nearTree, 100, {})).toMatchObject({ x: nearTree.x, y: nearTree.y, remainingMs: 0 });
  });

  it("can only be encountered in the forest when ready", () => {
    const slime = createRoamingSlime(() => 0);
    expect(slimeContact({ map: "camp", ...slime }, slime, 0, 100)).toBe(false);
    expect(slimeContact({ map: "forest", ...slime }, slime, 101, 100)).toBe(false);
    expect(slimeContact({ map: "forest", ...slime }, slime, 100, 100)).toBe(true);
    expect(slimeContact({ map: "forest", x: slime.x + 21, y: slime.y }, slime, 0, 100)).toBe(true);
    expect(slimeContact({ map: "forest", x: slime.x + 22, y: slime.y }, slime, 0, 100)).toBe(false);
  });

  it("returns wins and escapes to the forest, defeats to camp, and sets a respawn delay", () => {
    const position = { map: "forest", x: 1200, y: 360, facing: "right" };
    const battle = { worldEncounter: { returnPosition: position } };
    expect(finishWorldEncounter({}, { ...battle, result: "win" }, 100))
      .toMatchObject({ worldPreview: position, worldEnemyReadyAt: 600100, battle: null });
    expect(finishWorldEncounter({}, { ...battle, result: "flee" }, 100))
      .toMatchObject({ worldPreview: position, worldEnemyReadyAt: 10100, battle: null });
    expect(finishWorldEncounter({}, { ...battle, result: "lose" }, 100))
      .toMatchObject({ worldPreview: { map: "camp" }, worldEnemyReadyAt: 10100, battle: null });
  });
});
