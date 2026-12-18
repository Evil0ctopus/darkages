import { describe, it, expect } from "vitest";
import definitions from "../data/specializations.json";
import skills from "../data/skills.json";
import { canChooseSpecialization, chooseSpecialization, specializationEffects } from "../src/specializations.js";
import { progressActivity, startActivity } from "../src/gather.js";
import { progressCraft, startCraft } from "../src/craft.js";
import { exportSave, importCode, migrate, newState } from "../src/save.js";

const state = (overrides = {}) => ({
  location: "harbor",
  gold: 0,
  skills: {},
  inventory: {},
  ...overrides,
});

describe("skill specializations", () => {
  it("defines two distinct options for each gathering and production skill", () => {
    expect(Object.keys(definitions.skills).sort()).toEqual(Object.keys(skills.skills).sort());
    for (const [skill, definition] of Object.entries(definitions.skills)) {
      expect(Object.keys(definition.options), skill).toHaveLength(2);
      expect(new Set(Object.values(definition.options).map((option) => JSON.stringify(option.effects))).size, skill).toBe(2);
    }
  });

  it("unlocks at level 3, makes the first choice free, and blocks changes while busy", () => {
    const locked = state({ skills: { woodcutting: 199 } });
    expect(canChooseSpecialization(locked, "woodcutting", "swift_chopper")).toBe(false);
    const unlocked = state({ skills: { woodcutting: 200 } });
    expect(canChooseSpecialization(unlocked, "woodcutting", "swift_chopper")).toBe(true);
    const chosen = chooseSpecialization(unlocked, "woodcutting", "swift_chopper");
    expect(chosen.specializations).toEqual({ woodcutting: "swift_chopper" });
    expect(chosen.gold).toBe(0);
    for (const busy of [{ activity: { id: "chop_oak" } }, { craft: { id: "cook_minnow" } }, { travel: { to: "forest" } }]) {
      expect(canChooseSpecialization({ ...chosen, ...busy }, "woodcutting", "lumberjack")).toBe(false);
    }
  });

  it("charges 100 gold at a market to respecialize, without mutating a rejected choice", () => {
    const chosen = state({ location: "forest", gold: 500, skills: { mining: 200 }, specializations: { mining: "quick_miner" } });
    expect(chooseSpecialization(chosen, "mining", "prospector")).toBe(chosen);
    expect(canChooseSpecialization({ ...chosen, location: "harbor", gold: 99 }, "mining", "prospector")).toBe(false);
    const changed = chooseSpecialization({ ...chosen, location: "harbor" }, "mining", "prospector");
    expect(changed.specializations.mining).toBe("prospector");
    expect(changed.gold).toBe(400);
    expect(specializationEffects(changed, "mining")).toEqual({ rareMultiplier: 1.5 });
  });

  it("applies gathering speed, yield and rare-drop choices per completed cycle", () => {
    let s = startActivity(state({ skills: { woodcutting: 200 }, specializations: { woodcutting: "swift_chopper" } }), "chop_oak");
    s = progressActivity(s, 6400);
    expect(s.inventory.oak_log).toBe(1);

    s = startActivity(state({ skills: { woodcutting: 200 }, specializations: { woodcutting: "lumberjack" } }), "chop_oak");
    s = progressActivity(s, 8000);
    expect(s.inventory.oak_log).toBe(2);

    s = startActivity(state({ skills: { mining: 200 }, specializations: { mining: "prospector" } }), "mine_copper");
    s = progressActivity(s, 10000, undefined, () => 0.04);
    expect(s.inventory.raw_gem).toBe(1);
  });

  it("applies production yield and XP choices per completed craft cycle", () => {
    let s = startCraft(state({ skills: { cooking: 200 }, inventory: { minnow: 2 }, specializations: { cooking: "hearty_portions" } }), "cook_minnow");
    s = progressCraft(s, 6000);
    expect(s.inventory.cooked_minnow).toBe(2);

    s = startCraft(state({ skills: { smithing: 200 }, inventory: { copper_ore: 2 }, specializations: { smithing: "quicksmith" } }), "smelt_copper");
    s = progressCraft(s, 8000);
    expect(s.inventory.copper_bar).toBe(1);

    s = startCraft(state({ skills: { smithing: 200 }, inventory: { copper_ore: 2 }, specializations: { smithing: "master_smith" } }), "smelt_copper");
    s = progressCraft(s, 10000);
    expect(s.skills.smithing).toBe(215);
  });

  it("keeps older saves valid and preserves selections through export/import", async () => {
    const old = { ...newState("harbor"), version: 10, skills: { woodcutting: 200 }, campObjects: [] };
    expect(migrate(old).specializations).toBeUndefined();
    const save = { ...old, specializations: { woodcutting: "lumberjack" } };
    await expect(importCode(exportSave(save))).resolves.toMatchObject({
      skills: { woodcutting: 200 },
      specializations: { woodcutting: "lumberjack" },
    });
  });
});
