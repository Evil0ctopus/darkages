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
