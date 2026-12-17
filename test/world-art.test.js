import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { previewMap } from "../src/worldPreview.js";

function pngSize(path) {
  const png = readFileSync(path);
  expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

describe("connected-world art", () => {
  it("ships a 6-by-4 directional atlas and terrain used by the maps", () => {
    expect(pngSize("public/world/knight-walk.png")).toEqual([6 * 64, 4 * 64]);
    for (const tile of ["grass", "path", "water"]) {
      expect(pngSize(`public/world/${tile}.png`)).toEqual([192, 192]);
    }
    for (const map of Object.values(previewMap.maps)) {
      for (const { kind } of map.obstacles) {
        expect(["pond", "oak", "pine"]).toContain(kind);
        if (kind !== "pond") expect(pngSize(`public/world/${kind}.png`)).toEqual([112, 144]);
      }
    }
  });
});
