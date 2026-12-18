import { describe, it, expect } from "vitest";
import { advance, startTrip } from "../src/time.js";
import { startActivity, progressActivity, skillLevel, canDo } from "../src/gather.js";

const base = { location: "forest", travel: null, speed: 1, lastTick: 0, skills: {}, inventory: {} };

describe("gathering", () => {
  it("yields items and xp each completed cycle, repeating", () => {
    let s = startActivity(base, "chop_oak");
    s = advance(s, 4000);
    expect(s.inventory.oak_log).toBeUndefined();
    s = advance(s, 16000);
    expect(s.inventory.oak_log).toBe(2);
    expect(s.skills.woodcutting).toBe(20);
  });

  it("unlocks sunleaf and dusk mushrooms at their Foraging levels", () => {
    expect(canDo({ ...base, skills: { foraging: 799 } }, "forage_sunleaf")).toBe(false);
    expect(canDo({ ...base, skills: { foraging: 800 } }, "forage_sunleaf")).toBe(true);
    expect(canDo({ ...base, skills: { foraging: 2449 } }, "forage_dusk_mushroom")).toBe(false);
    expect(canDo({ ...base, skills: { foraging: 2450 } }, "forage_dusk_mushroom")).toBe(true);
  });

  it("awards tiered Foraging output, XP and rare Glowcaps", () => {
    let s = startActivity({ ...base, skills: { foraging: 800 } }, "forage_sunleaf");
    s = advance(s, 18000);
    expect(s.inventory.herb).toBe(2);
    expect(s.skills.foraging).toBe(845);

    s = startActivity({ ...base, location: "marsh", skills: { foraging: 2450 } }, "forage_dusk_mushroom");
    s = advance(s, 28000);
    expect(s.inventory.mushroom).toBe(2);
    expect(s.skills.foraging).toBe(2540);
  });

  it("rolls each Dusk Mushroom and Sunleaf rare drop per completed cycle", () => {
    let s = startActivity({ ...base, skills: { foraging: 800 } }, "forage_sunleaf");
    s = progressActivity(s, 36000, undefined, () => 0);
    expect(s.inventory.herb).toBe(4);
    expect(s.inventory.glowcap).toBe(2);

    s = startActivity({ ...base, location: "marsh", skills: { foraging: 2450 } }, "forage_dusk_mushroom");
    s = progressActivity(s, 56000, undefined, () => 0);
    expect(s.inventory.mushroom).toBe(4);
    expect(s.inventory.glowcap).toBe(2);
  });

  it("enforces level requirements", () => {
    expect(canDo(base, "chop_ironbark")).toBe(false);
    expect(canDo({ ...base, skills: { woodcutting: 450 } }, "chop_ironbark")).toBe(true);
    expect(skillLevel(450)).toBe(4);
  });

  it("unlocks mature oak and ancient ironbark at their Woodcutting levels", () => {
    expect(canDo({ ...base, skills: { woodcutting: 799 } }, "chop_mature_oak")).toBe(false);
    expect(canDo({ ...base, skills: { woodcutting: 800 } }, "chop_mature_oak")).toBe(true);
    expect(canDo({ ...base, skills: { woodcutting: 2449 } }, "chop_ancient_ironbark")).toBe(false);
    expect(canDo({ ...base, skills: { woodcutting: 2450 } }, "chop_ancient_ironbark")).toBe(true);
  });

  it("awards the tiered Woodcutting output and XP for a completed cycle", () => {
    let s = startActivity({ ...base, skills: { woodcutting: 800 } }, "chop_mature_oak");
    s = advance(s, 18000);
    expect(s.inventory.oak_log).toBe(2);
    expect(s.skills.woodcutting).toBe(845);

    s = startActivity({ ...base, location: "falls", skills: { woodcutting: 2450 } }, "chop_ancient_ironbark");
    s = advance(s, 28000);
    expect(s.inventory.ironbark_log).toBe(2);
    expect(s.skills.woodcutting).toBe(2540);
  });

  it("speed scales gathering and travel cancels it", () => {
    let s = startActivity({ ...base, speed: 10 }, "chop_oak");
    s = advance(s, 4000);
    expect(s.inventory.oak_log).toBe(5);
    expect(startTrip(s, "harbor", 1000, 4000).activity).toBeNull();
  });
});
