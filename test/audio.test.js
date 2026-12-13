import { describe, it, expect } from "vitest";
import { THEMES, themeFor, barNotes } from "../src/music.js";
import { AMBIENCE } from "../src/ambience.js";
import { battleSounds } from "../src/battleSounds.js";
import { SOUNDS } from "../src/audio.js";
import world from "../data/locations.json";

describe("music", () => {
  it("every biome has a theme and an ambience", () => {
    for (const loc of Object.values(world.locations)) {
      expect(THEMES[loc.biome], loc.biome).toBeDefined();
      expect(AMBIENCE[loc.biome], loc.biome).toBeDefined();
    }
  });

  it("picks battle, boss or location music, and goes quiet on a result", () => {
    expect(themeFor({ biome: "keep" })).toBe("keep");
    expect(themeFor({ biome: "keep", battle: true })).toBe("battle");
    expect(themeFor({ biome: "keep", battle: true, boss: true })).toBe("boss");
    expect(themeFor({ biome: "keep", battle: true, result: true })).toBeNull();
    expect(themeFor({ biome: "nowhere" })).toBe("coast");
  });

  it("bars are deterministic, in range and only battle themes have drums", () => {
    for (const id of Object.keys(THEMES)) {
      for (let bar = 0; bar < 4; bar++) {
        const notes = barNotes(id, bar, 7);
        expect(barNotes(id, bar, 7)).toEqual(notes);
        for (const n of notes) {
          expect(n.t).toBeGreaterThanOrEqual(0);
          expect(n.t + n.d).toBeLessThanOrEqual(4.01);
          if (n.midi != null) expect(n.midi).toBeGreaterThan(20);
        }
        expect(notes.some((n) => n.voice === "kick")).toBe(!!THEMES[id].drums);
        expect(notes.some((n) => n.voice === "pad")).toBe(true);
      }
    }
  });
});

describe("battle sounds", () => {
  const unit = (uid, side, hp, skills = [], x = 0) => ({ uid, side, hp, x, y: 0, skills });
  const base = (units, log = ["start"]) => ({ encounterId: "e", units, order: ["p"], turn: 0, log, result: null });

  it("plays a skill sound then a hit, and death when a unit drops", () => {
    const prev = base([unit("p", "party", 10, [{ name: "Slash", type: "attack", range: 1 }]), unit("e0", "enemy", 5)]);
    const next = { ...base([unit("p", "party", 10), unit("e0", "enemy", 0)], ["start", "Hero uses Slash: Foe -5 HP (back hit) (defeated)"]) };
    expect(battleSounds(prev, next).map(([n]) => n)).toEqual(["slash", "crit", "death"]);
  });

  it("maps ranged, magic, fire and heal skills", () => {
    const sound = (skill) => {
      const prev = base([unit("p", "party", 10, [skill]), unit("e0", "enemy", 5)]);
      const next = base([unit("p", "party", 10), unit("e0", "enemy", 5)], ["start", `Hero uses ${skill.name}: ok`]);
      return battleSounds(prev, next)[0][0];
    };
    expect(sound({ name: "Aimed Shot", type: "attack", range: 4 })).toBe("arrow");
    expect(sound({ name: "Bolt", type: "attack", range: 3, magic: true })).toBe("magic");
    expect(sound({ name: "Fire Breath", type: "attack", range: 3, magic: true })).toBe("fire");
    expect(sound({ name: "Mend", type: "heal", range: 2 })).toBe("heal");
  });

  it("plays steps for movement and win/lose stingers", () => {
    const prev = base([unit("p", "party", 10, [], 0)]);
    expect(battleSounds(prev, base([unit("p", "party", 10, [], 2)])).map(([n]) => n)).toEqual(["step"]);
    expect(battleSounds(prev, { ...prev, result: "win" })[0][0]).toBe("win");
  });

  it("every sound it can ask for exists", () => {
    for (const n of ["slash", "arrow", "magic", "fire", "heal", "buff", "hit", "crit", "stun", "poison", "step", "death", "win", "lose", "click"]) {
      expect(SOUNDS[n], n).toBeDefined();
    }
  });
});
