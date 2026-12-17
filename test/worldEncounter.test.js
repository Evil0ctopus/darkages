import { describe, expect, it } from "vitest";
import { FOREST_SLIME, finishWorldEncounter, roamingSlime, slimeContact } from "../src/worldEncounter.js";
import { canStand, previewMap } from "../src/worldPreview.js";

describe("forest encounter", () => {
  it("roams within its patrol and can only be encountered in the forest when ready", () => {
    expect(roamingSlime(1000).x).toBe(FOREST_SLIME.x + FOREST_SLIME.patrol);
    const slime = roamingSlime(0);
    expect(slimeContact({ map: "camp", ...slime }, slime, 0, 100)).toBe(false);
    expect(slimeContact({ map: "forest", ...slime }, slime, 101, 100)).toBe(false);
    expect(slimeContact({ map: "forest", ...slime }, slime, 100, 100)).toBe(true);
    expect(slimeContact({ map: "forest", x: slime.x + 26, y: slime.y }, slime, 0, 100)).toBe(false);
    for (let x = slime.x - FOREST_SLIME.patrol; x <= slime.x + FOREST_SLIME.patrol; x += 8) {
      expect(canStand(x, slime.y, previewMap.maps.forest, {}, "forest")).toBe(true);
    }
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
