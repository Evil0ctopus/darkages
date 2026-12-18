import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { loadState, saveState, resetState, newState, migrate, importSave, exportSave, SAVE_VERSION, BACKUP_KEY, InvalidCampSaveError, InvalidWorldEncounterSaveError } from "../src/save.js";
import { createBattle } from "../src/battle.js";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => void data.set(k, String(v)),
    removeItem: (k) => void data.delete(k),
  };
}

beforeEach(() => vi.stubGlobal("localStorage", memoryStorage()));
afterEach(() => vi.unstubAllGlobals());

describe("save storage", () => {
  it("starts fresh when nothing is stored", () => {
    expect(loadState("village", 5)).toMatchObject({ location: "village", version: SAVE_VERSION });
  });

  it("round-trips a saved state", () => {
    const s = { ...newState("village", 100), gold: 42 };
    expect(saveState(s)).toBe(true);
    expect(loadState("village")).toEqual(s);
    resetState();
    expect(loadState("village").gold).toBeUndefined();
  });

  it("keeps a backup of an unreadable save instead of losing it", () => {
    localStorage.setItem("darkages-save-v1", "{not json");
    expect(loadState("village").location).toBe("village");
    expect(localStorage.getItem(BACKUP_KEY)).toBe("{not json");
  });

  it("rejects well-formed JSON that is not a save", () => {
    localStorage.setItem("darkages-save-v1", JSON.stringify({ location: 5 }));
    expect(loadState("village").location).toBe("village");
    expect(localStorage.getItem(BACKUP_KEY)).not.toBeNull();
  });

  it("reports a failed write instead of throwing", () => {
    vi.stubGlobal("localStorage", { ...memoryStorage(), setItem: () => { throw new Error("quota"); } });
    expect(saveState(newState("village"))).toBe(false);
  });
});

describe("save migration and import", () => {
  it("preserves encounter state through storage and exports", async () => {
    const s = {
      ...newState("harbor", 100), worldEnemyReadyAt: 500,
      battle: { ...createBattle([{ id: "knight", xp: 0 }], "forest_slime"), worldEncounter: { returnPosition: { map: "forest", x: 1200, y: 360, facing: "right" } } },
    };
    saveState(s);
    expect(loadState("harbor")).toEqual(s);
    expect(importSave(exportSave(s))).toEqual(s);
    const { importCode, shareCode } = await import("../src/save.js");
    expect(await importCode(await shareCode(s))).toEqual(s);
  });

  it("rejects malformed world battles without overwriting the original save", async () => {
    const battle = {
      ...createBattle([{ id: "knight", xp: 0 }], "forest_slime"),
      worldEncounter: { returnPosition: { map: "forest", x: 1200, y: 360, facing: "right" } },
    };
    const { importCode, shareCode } = await import("../src/save.js");
    for (const invalid of [
      { ...newState("harbor", 100), worldEnemyReadyAt: -1, battle },
      ...[
        { units: undefined }, { units: [] }, { units: [null] }, { order: undefined }, { order: [] },
        { order: ["unknown", battle.order[1]] }, { turn: 2 }, { turnState: null },
        { walls: undefined }, { log: undefined }, { worldEncounter: undefined }, { worldEncounter: null },
      ].map((change) => ({ ...newState("harbor", 100), battle: { ...battle, ...change } })),
    ]) {
      const raw = JSON.stringify(invalid);
      localStorage.setItem("darkages-save-v1", raw);
      expect(() => loadState("harbor")).toThrow(InvalidWorldEncounterSaveError);
      expect(localStorage.getItem("darkages-save-v1")).toBe(raw);
      expect(importSave(exportSave(invalid))).toBeNull();
      expect(await importCode(await shareCode(invalid))).toBeNull();
    }
  });

  it("continues accepting legacy battles without a world encounter marker", () => {
    const s = { ...newState("harbor", 100), battle: createBattle([{ id: "knight", xp: 0 }], "slime_swarm") };
    saveState(s);
    expect(loadState("harbor")).toEqual(s);
    expect(importSave(exportSave(s))).toEqual(s);
  });
  it("migrates the preview field without changing legacy progress and preserves it through storage and export", async () => {
    const old = {
      version: 4, location: "forest", lastTick: 100, speed: 2,
      inventory: { herb: 5 }, party: [{ id: "knight", xp: 120 }], battle: { turn: 4 },
    };
    const migrated = migrate(old);
    expect(migrated).toEqual({
      ...old, version: SAVE_VERSION, worldPreview: null, worldResources: {}, worldFishingAssist: false, campObjects: [], worldEnemyReadyAt: 0,
    });
    const saved = {
      ...migrated, worldPreview: { map: "forest", x: 400, y: 700, facing: "left" },
      worldResources: {
        camp: {
          "pine:12:4": { hitsRemaining: 2, regrowsAt: 0 },
          "herb-camp-1": { hitsRemaining: 0, regrowsAt: 601000 },
        },
      },
    };
    saveState(saved);
    expect(loadState("harbor")).toEqual(saved);
    expect(importSave(exportSave(saved))).toEqual(saved);
    const { importCode, shareCode } = await import("../src/save.js");
    expect(await importCode(await shareCode(saved))).toEqual(saved);
  });

  it("moves a v5 proving-ground position to camp without changing legacy progress", () => {
    const old = {
      version: 5, location: "forest", lastTick: 100, inventory: { herb: 5 },
      worldPreview: { map: "proving-ground", x: 400, y: 700, facing: "left" },
    };
    const migrated = migrate(old);
    expect(migrated).toEqual({
      ...old, version: SAVE_VERSION, worldPreview: { map: "camp", x: 360, y: 360, facing: "down" },
      worldResources: {}, worldFishingAssist: false, campObjects: [], worldEnemyReadyAt: 0,
    });

    expect(migrate(migrated)).toEqual(migrated);
    expect(importSave(exportSave(migrated))).toEqual(migrated);
  });

  it("defaults fishing assist off and preserves the user's saved choice through exports", async () => {
    const old = { version: 7, location: "forest", lastTick: 100, worldResources: {} };
    expect(migrate(old).worldFishingAssist).toBe(false);
    expect(migrate({ ...old, worldFishingAssist: true }).worldFishingAssist).toBe(true);
    expect(newState("harbor").worldFishingAssist).toBe(false);
    const enabled = migrate({ ...old, worldFishingAssist: true });
    expect(importSave(exportSave(enabled))).toEqual(enabled);
    const { importCode, shareCode } = await import("../src/save.js");
    expect(await importCode(await shareCode(enabled))).toEqual(enabled);
  });

  it("migrates existing tree timers and preserves removed stumps through storage and exports", async () => {
    const old = {
      ...newState("harbor", 100), version: 8,
      worldResources: { camp: { "practice-tree": { hitsRemaining: 0, regrowsAt: 601000 } } },
    };
    expect(migrate(old).worldResources).toEqual(old.worldResources);
    const removed = {
      ...migrate(old), worldResources: { camp: { "practice-tree": { hitsRemaining: 0, regrowsAt: 0, removed: true } } },
    };
    saveState(removed);
    expect(loadState("harbor")).toEqual(removed);
    expect(importSave(exportSave(removed))).toEqual(removed);
    const { importCode, shareCode } = await import("../src/save.js");
    expect(await importCode(await shareCode(removed))).toEqual(removed);
  });

  it("rejects malformed world-resource state on import", () => {
    const malformed = exportSave({
      ...newState("village", 5),
      worldResources: { camp: { "pine:12:4": { hitsRemaining: -1, regrowsAt: 0 } } },
    });

    expect(importSave(malformed)).toBeNull();
    const unknownNode = exportSave({
      ...newState("village", 5),
      worldResources: { camp: { "herb-camp-unknown": { hitsRemaining: 0, regrowsAt: 1000 } } },
    });
    expect(importSave(unknownNode)).toBeNull();
    expect(importSave(exportSave({ ...newState("village", 5), worldFishingAssist: "yes" }))).toBeNull();
  });

  it("migrates and preserves camp placements through storage and export/import", async () => {
    const old = { version: 9, location: "harbor", lastTick: 100, inventory: { oak_log: 3 } };
    expect(migrate(old).campObjects).toEqual([]);
    const state = { ...migrate(old), campObjects: [{ id: 1, kind: "tent", x: 37, y: 19 }] };
    saveState(state);
    expect(loadState("harbor")).toEqual(state);
    expect(importSave(exportSave(state))).toEqual(state);
    const { importCode, shareCode } = await import("../src/save.js");
    expect(await importCode(await shareCode(state))).toEqual(state);
    expect(importSave(exportSave({ ...state, campObjects: [{ id: 1, kind: "tent", x: 8, y: 7 }] }))).toBeNull();
  });

  it("preserves chest contents through migration, reload and both export formats", async () => {
    const old = { ...newState("harbor", 100), version: 11, campObjects: [{ id: 1, kind: "tent", x: 37, y: 19 }] };
    expect(migrate(old).campObjects).toEqual(old.campObjects);
    const state = { ...migrate(old), campObjects: [{ id: 1, kind: "chest", x: 37, y: 19, name: "Supplies", items: { herb: 3 } }] };
    saveState(state);
    expect(loadState("harbor")).toEqual(state);
    expect(importSave(exportSave(state))).toEqual(state);
    const { importCode, shareCode } = await import("../src/save.js");
    expect(await importCode(await shareCode(state))).toEqual(state);
    const invalid = { ...state, campObjects: [{ ...state.campObjects[0], items: { herb: -1 } }] };
    expect(importSave(exportSave(invalid))).toBeNull();
    const raw = JSON.stringify(invalid);
    localStorage.setItem("darkages-save-v1", raw);
    expect(() => loadState("harbor")).toThrow(InvalidCampSaveError);
    expect(localStorage.getItem("darkages-save-v1")).toBe(raw);
  });

  it("does not replace a save containing invalid camp data", () => {
    for (const campObjects of [[{ id: 1, kind: "tent", x: 8, y: 7 }], null, undefined]) {
      const raw = JSON.stringify({ ...newState("harbor", 100), campObjects });
      localStorage.setItem("darkages-save-v1", raw);
      expect(() => loadState("harbor")).toThrow(InvalidCampSaveError);
      expect(localStorage.getItem("darkages-save-v1")).toBe(raw);
      expect(importSave(btoa(raw))).toBeNull();
    }
  });

  it("upgrades a v1 save step by step without touching existing progress", () => {
    const v1 = { version: 1, location: "forest", lastTick: 5, gold: 40, inventory: { herb: 3 }, party: [{ id: "knight", xp: 120 }] };
    const up = migrate(v1);
    expect(up).toMatchObject({ version: SAVE_VERSION, location: "forest", gold: 40, inventory: { herb: 3 }, party: [{ id: "knight", xp: 120 }] });
    expect(up).toMatchObject({ achievements: [], ascensions: 0, gear: [], gearSeq: 0, rift: null, riftBest: 0 });
    expect(migrate(up)).toEqual(up);
  });

  it("an old save with no version field is treated as v1 and keeps later-added fields", () => {
    const up = migrate({ location: "harbor", lastTick: 1, riftBest: 7, gear: ["x"] });
    expect(up).toMatchObject({ version: SAVE_VERSION, riftBest: 7, gear: ["x"] });
  });

  it("does not clobber fields already present", () => {
    expect(migrate({ location: "a", lastTick: 1, achievements: ["x"], ascensions: 2 })).toMatchObject({ achievements: ["x"], ascensions: 2 });
  });

  it("rejects garbage and saves failing validation", () => {
    expect(importSave("%%%")).toBeNull();
    expect(importSave(btoa("[]"))).toBeNull();
    const good = exportSave({ location: "nowhere", lastTick: 1 });
    expect(importSave(good, (s) => s.location === "village")).toBeNull();
    expect(importSave(good)).toMatchObject({ location: "nowhere" });
  });

  it("survives non-ASCII names", () => {
    const s = { location: "a", lastTick: 1, party: [{ id: "knight", name: "Ségolène ⚔" }] };
    expect(importSave(exportSave(s)).party[0].name).toBe("Ségolène ⚔");
  });
});

describe("share codes", () => {
  const state = { ...newState("village", 5), gold: 9, party: Array.from({ length: 24 }, (_, i) => ({ id: `job${i}`, xp: i * 1000, learned: ["Slash", "Guard", "Rush"] })) };

  it("round-trips, is shorter than a plain export, and still reads old exports", async () => {
    const { shareCode, importCode, CODE_PREFIX } = await import("../src/save.js");
    const code = await shareCode(state);
    expect(code.startsWith(CODE_PREFIX)).toBe(true);
    expect(code.length).toBeLessThan(exportSave(state).length);
    expect(await importCode(code)).toMatchObject({ gold: 9, version: SAVE_VERSION });
    expect(await importCode(exportSave(state))).toMatchObject({ gold: 9 });
  });

  it("rejects garbage and saves that fail validation", async () => {
    const { shareCode, importCode, CODE_PREFIX } = await import("../src/save.js");
    expect(await importCode(`${CODE_PREFIX}not-a-code`)).toBeNull();
    expect(await importCode("hello")).toBeNull();
    expect(await importCode(await shareCode(state), () => false)).toBeNull();
  });
});
