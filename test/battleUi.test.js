import { afterEach, expect, it, vi } from "vitest";
import { createBattle } from "../src/battle.js";
import { createBattleUi } from "../src/battleUi.js";

vi.mock("../src/audio.js", () => ({ play: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("saves a lethal result immediately but exposes it to music only after playback", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("window", { matchMedia: () => ({ matches: true }) });
  vi.stubGlobal("Image", class {});
  const element = () => ({
    style: {}, innerHTML: "", textContent: "",
    append: vi.fn(), remove: vi.fn(),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 64, height: 64 }),
  });
  vi.stubGlobal("document", {
    baseURI: "https://example.test/darkages/",
    activeElement: null,
    addEventListener: vi.fn(),
    createElement: element,
  });
  const listeners = {};
  const root = {
    ...element(),
    dataset: {},
    contains: () => false,
    setAttribute: vi.fn(),
    querySelectorAll: () => [],
    querySelector: (selector) => selector === ".grid" ? null : element(),
    addEventListener: (name, handler) => { listeners[name] = handler; },
  };
  const persisted = vi.fn();
  const ui = createBattleUi(root, vi.fn(), persisted);
  const battle = createBattle([{ id: "knight", xp: 0 }], "slime_swarm");
  battle.units = battle.units.slice(0, 2);
  battle.order = battle.units.map((u) => u.uid);
  Object.assign(battle.units[1], { x: 1, y: 1, hp: 1 });
  ui.start(null, null, battle);
  const click = (button, cell) => listeners.click({
    target: { closest: (selector) => selector === "button" ? button : cell },
  });
  click({ dataset: { do: "skill", skill: "0" } }, null);
  click(null, { dataset: { x: "1", y: "1" } });

  expect(persisted.mock.lastCall[0].result).toBe("win");
  expect(ui.sound()).toMatchObject({ battle: true, result: false });
  await vi.advanceTimersByTimeAsync(100);
  expect(ui.sound().result).toBe(false);
  await vi.advanceTimersByTimeAsync(180);
  expect(ui.sound()).toMatchObject({ battle: true, result: true });
});
