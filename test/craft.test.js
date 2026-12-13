import { describe, it, expect } from "vitest";
import { advance, startTrip } from "../src/time.js";
import { startCraft, canCraft } from "../src/craft.js";
import { startActivity } from "../src/gather.js";

const base = { location: "ruins", travel: null, speed: 1, lastTick: 0, skills: {}, inventory: { copper_ore: 5 } };

describe("crafting", () => {
  it("consumes inputs upfront and repeats until materials run out", () => {
    let s = startCraft(base, "smelt_copper");
    expect(s.inventory.copper_ore).toBe(3);
    s = advance(s, 10000);
    expect(s.inventory.copper_bar).toBe(1);
    expect(s.inventory.copper_ore).toBe(1);
    s = advance(s, 20000);
    expect(s.inventory.copper_bar).toBe(2);
    expect(s.craft).toBeNull();
    expect(s.skills.smithing).toBe(24);
  });

  it("requires materials and level", () => {
    expect(canCraft({ ...base, inventory: { copper_ore: 1 } }, "smelt_copper")).toBe(false);
    expect(canCraft({ ...base, inventory: { copper_bar: 3, oak_log: 1 } }, "forge_copper_sword")).toBe(false);
  });

  it("is exclusive with gathering and travel", () => {
    const crafting = startCraft(base, "smelt_copper");
    expect(startActivity(crafting, "mine_copper").craft).toBeNull();
    expect(startTrip(crafting, "forest", 1000, 0).craft).toBeNull();
  });
});
