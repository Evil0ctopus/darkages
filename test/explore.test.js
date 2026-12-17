import { describe, expect, it } from "vitest";
import world from "../data/locations.json";
import { forestEntrance, forestSpots, moveInForest, nearbyForestSpots } from "../src/explore.js";

describe("Whisperwood exploration", () => {
  it("moves one tile and stops at resources and the edge", () => {
    const start = forestEntrance();
    expect(moveInForest(start, "up")).toEqual({ x: 1, y: 1 });
    expect(moveInForest({ x: 1, y: 1 }, "right")).toEqual({ x: 1, y: 1 });
    expect(moveInForest({ x: 0, y: 0 }, "left")).toEqual({ x: 0, y: 0 });
    expect(moveInForest(start, "invalid")).toEqual(start);
  });

  it("only offers adjacent resources that exist at Whisperwood", () => {
    expect(nearbyForestSpots({ x: 1, y: 1 }).map((s) => s.activity)).toEqual(["chop_oak"]);
    expect(nearbyForestSpots(forestEntrance())).toEqual([]);
    for (const spot of forestSpots) expect(world.locations.forest.activities).toContain(spot.activity);
  });
});
