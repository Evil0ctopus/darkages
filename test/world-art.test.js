import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { previewMap } from "../src/worldPreview.js";
import artVersions from "../data/world-art.json";

function pngSize(path) {
  const png = readFileSync(path);
  expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

describe("connected-world art", () => {
  it("ships directional walking, practice actions and terrain used by the maps", () => {
    expect(pngSize("public/world/knight-walk.png")).toEqual([8 * 64, 4 * 64]);
    expect(pngSize("public/world/knight-idle.png")).toEqual([4 * 64, 4 * 64]);
    expect(pngSize("public/world/knight-fishing.png")).toEqual([4 * 96, 4 * 96]);
    expect(pngSize("public/world/knight-practice.png")).toEqual([6 * 96, 8 * 96]);
    expect(pngSize("public/world/path-edges.png")).toEqual([4 * 48, 4 * 48]);
    expect(pngSize("public/world/chest.png")).toEqual([48, 48]);
    for (const tile of ["grass", "path", "water", "shore"]) {
      expect(pngSize(`public/world/${tile}.png`)).toEqual([192, 192]);
    }
    const sizes = {
      oak: [112, 144], pine: [112, 144], tent: [112, 112],
      campfire: [48, 48], signpost: [48, 80], flowers: [48, 48], dummy: [48, 72],
    };
    for (const map of Object.values(previewMap.maps)) {
      for (const { kind } of map.obstacles) {
        if (kind !== "pond") {
          expect(sizes[kind]).toBeDefined();
          expect(pngSize(`public/world/${kind}.png`)).toEqual(sizes[kind]);
        }
      }
      for (const { kind } of map.decorations ?? []) {
        expect(sizes[kind]).toBeDefined();
        expect(pngSize(`public/world/${kind}.png`)).toEqual(sizes[kind]);
      }
    }
  });

  it("ties every artwork cache key to its exact generated content", () => {
    for (const [name, version] of Object.entries(artVersions)) {
      expect(createHash("sha256").update(readFileSync(`public/world/${name}.png`)).digest("hex").slice(0, 16)).toBe(version);
    }
  });
});
