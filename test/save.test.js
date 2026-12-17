import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { loadState, saveState, resetState, newState, migrate, importSave, exportSave, SAVE_VERSION, BACKUP_KEY } from "../src/save.js";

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
  it("migrates the preview field without changing legacy progress and preserves it through storage and export", async () => {
    const old = {
      version: 4, location: "forest", lastTick: 100, speed: 2,
      inventory: { herb: 5 }, party: [{ id: "knight", xp: 120 }], battle: { turn: 4 },
    };
    const migrated = migrate(old);
    expect(migrated).toEqual({ ...old, version: SAVE_VERSION, worldPreview: null });
    const saved = { ...migrated, worldPreview: { map: "forest", x: 400, y: 700, facing: "left" } };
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
    });
    expect(migrate(migrated)).toEqual(migrated);
    expect(importSave(exportSave(migrated))).toEqual(migrated);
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
