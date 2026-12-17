import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { refreshGame } from "../src/update.js";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function setup(registration) {
  vi.stubEnv("BASE_URL", "./");
  const save = vi.fn(() => true);
  const status = vi.fn();
  const replace = vi.fn();
  const remove = vi.fn().mockResolvedValue(true);
  vi.stubGlobal("location", { href: "https://game.test/darkages/?speed=1#party", replace });
  vi.stubGlobal("document", { baseURI: "https://game.test/darkages/" });
  vi.stubGlobal("navigator", { serviceWorker: { getRegistration: vi.fn().mockResolvedValue(registration) } });
  vi.stubGlobal("caches", { keys: vi.fn().mockResolvedValue(["darkages-v1", "darkages-v3", "another-app", "darkages-save-backup"]), delete: remove });
  const request = vi.fn().mockImplementation(async () => new Response("<html>game</html>", { headers: { "content-type": "text/html" } }));
  vi.stubGlobal("fetch", request);
  return { save, status, replace, remove, request };
}

describe("save-safe game updates", () => {
  it("fetches fresh files, clears only downloaded game caches and saves again before reloading", async () => {
    const ctx = setup();
    await refreshGame(ctx.save, ctx.status);
    expect(ctx.save).toHaveBeenCalledTimes(2);
    const [url, options] = ctx.request.mock.calls[0];
    expect(new URL(url).pathname).toBe("/darkages/");
    expect(new URL(url).searchParams.has("_update")).toBe(true);
    expect(options.cache).toBe("no-store");
    expect(ctx.remove.mock.calls).toEqual([["darkages-v1"], ["darkages-v3"]]);
    expect(ctx.replace).toHaveBeenCalledWith(url);
    expect(new URL(url).searchParams.get("speed")).toBe("1");
    expect(new URL(url).hash).toBe("#party");
    expect(ctx.save.mock.invocationCallOrder[0]).toBeLessThan(ctx.request.mock.invocationCallOrder[0]);
    expect(ctx.save.mock.invocationCallOrder[1]).toBeLessThan(ctx.remove.mock.invocationCallOrder[0]);
  });

  it("does not fetch, clear caches or reload if progress cannot be saved", async () => {
    const ctx = setup();
    ctx.save.mockReturnValue(false);
    await expect(refreshGame(ctx.save, ctx.status)).rejects.toThrow("Export your save");
    expect(ctx.request).not.toHaveBeenCalled();
    expect(ctx.remove).not.toHaveBeenCalled();
    expect(ctx.replace).not.toHaveBeenCalled();
  });

  it("keeps the offline files and current game when the network is unavailable", async () => {
    const ctx = setup();
    ctx.request.mockRejectedValue(new Error("Offline"));
    await expect(refreshGame(ctx.save, ctx.status)).rejects.toThrow("Offline");
    expect(ctx.remove).not.toHaveBeenCalled();
    expect(ctx.replace).not.toHaveBeenCalled();
  });

  it.each([
    new Response("unavailable", { status: 503 }),
    new Response("not a game page", { headers: { "content-type": "text/plain" } }),
  ])("rejects unsuccessful or non-HTML update responses", async (response) => {
    const ctx = setup();
    ctx.request.mockResolvedValue(response);
    await expect(refreshGame(ctx.save, ctx.status)).rejects.toThrow("unavailable");
    expect(ctx.remove).not.toHaveBeenCalled();
    expect(ctx.replace).not.toHaveBeenCalled();
  });

  it("activates a waiting worker without unregistering it or losing subscriptions", async () => {
    let listener;
    const worker = {
      state: "installed",
      addEventListener: vi.fn((_, callback) => { listener = callback; }),
      removeEventListener: vi.fn(),
      postMessage: vi.fn(() => { worker.state = "activated"; listener(); }),
    };
    const registration = { scope: "https://game.test/darkages/", update: vi.fn().mockResolvedValue(), waiting: worker, unregister: vi.fn() };
    const ctx = setup(registration);
    await refreshGame(ctx.save, ctx.status);
    expect(registration.update).toHaveBeenCalledOnce();
    expect(worker.postMessage).toHaveBeenCalledWith({ type: "activate-update" });
    expect(worker.removeEventListener).toHaveBeenCalled();
    expect(registration.unregister).not.toHaveBeenCalled();
    expect(ctx.replace).toHaveBeenCalledOnce();
  });

  it("times out a worker check without clearing offline files or reloading", async () => {
    vi.useFakeTimers();
    const ctx = setup({ scope: "https://game.test/darkages/", update: () => new Promise(() => {}) });
    const outcome = expect(refreshGame(ctx.save, ctx.status)).rejects.toThrow("timed out");
    await vi.advanceTimersByTimeAsync(15000);
    await outcome;
    expect(ctx.remove).not.toHaveBeenCalled();
    expect(ctx.replace).not.toHaveBeenCalled();
  });

  it("can refresh without service-worker or CacheStorage support", async () => {
    const ctx = setup();
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("caches", undefined);
    await refreshGame(ctx.save, ctx.status);
    expect(ctx.replace).toHaveBeenCalledOnce();
  });

  it("keeps caches and the current page if the worker update fails", async () => {
    const ctx = setup({ scope: "https://game.test/darkages/", update: vi.fn().mockRejectedValue(new Error("Worker unavailable")) });
    await expect(refreshGame(ctx.save, ctx.status)).rejects.toThrow("Worker unavailable");
    expect(ctx.remove).not.toHaveBeenCalled();
    expect(ctx.replace).not.toHaveBeenCalled();
  });

  it("retains offline files and does not reload when the final save fails", async () => {
    const ctx = setup();
    ctx.save.mockReturnValueOnce(true).mockReturnValueOnce(false);
    await expect(refreshGame(ctx.save, ctx.status)).rejects.toThrow("latest progress");
    expect(ctx.remove).not.toHaveBeenCalled();
    expect(ctx.replace).not.toHaveBeenCalled();
  });

  it("does not reload when cache cleanup fails", async () => {
    const ctx = setup();
    ctx.remove.mockRejectedValue(new Error("Cache storage blocked"));
    await expect(refreshGame(ctx.save, ctx.status)).rejects.toThrow("Cache storage blocked");
    expect(ctx.replace).not.toHaveBeenCalled();
  });
});

function loadWorker() {
  const events = {};
  const remove = vi.fn().mockResolvedValue(true);
  const network = vi.fn().mockResolvedValue(new Response("fresh", { headers: { "content-type": "text/html" } }));
  const put = vi.fn();
  runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
    self: { addEventListener: (type, handler) => { events[type] = handler; }, location: { origin: "https://game.test" }, clients: { claim: vi.fn() } },
    caches: {
      keys: async () => ["darkages-v1", "darkages-v2", "darkages-v3", "another-app"],
      delete: remove,
      open: async () => ({ match: async () => undefined, put }),
    },
    fetch: network, URL, setTimeout, clearTimeout,
  });
  return { events, remove, network, put };
}

describe("update-aware service worker", () => {
  it("removes obsolete game caches on activation without touching other apps", async () => {
    const worker = loadWorker();
    let done;
    worker.events.activate({ waitUntil: (promise) => { done = promise; } });
    await done;
    expect(worker.remove.mock.calls).toEqual([["darkages-v1"], ["darkages-v2"]]);
  });

  it("fetches a preliminary refresh without changing the offline shell", async () => {
    const worker = loadWorker();
    const request = new Request("https://game.test/darkages/?v=bootstrap&_update=123");
    let done;
    worker.events.fetch({ request, respondWith: (promise) => { done = promise; } });
    await done;
    expect(worker.network).toHaveBeenCalledWith(request, { cache: "no-store" });
    expect(worker.put).not.toHaveBeenCalled();
  });

  it("retains a canonical offline shell on the final refresh navigation", async () => {
    const worker = loadWorker();
    const request = { url: "https://game.test/darkages/?v=bootstrap&_update=123", method: "GET", mode: "navigate" };
    let done;
    worker.events.fetch({ request, respondWith: (promise) => { done = promise; } });
    await done;
    expect(worker.network).toHaveBeenCalledWith(request, { cache: "no-store" });
    expect(worker.put.mock.calls.map(([url]) => url)).toEqual([
      "https://game.test/darkages/?v=bootstrap", "https://game.test/darkages/",
    ]);
    expect(await worker.put.mock.calls[0][1].text()).toBe("fresh");
  });

  it("revalidates unhashed files instead of reusing a stale HTTP-cache response", async () => {
    const worker = loadWorker();
    const request = new Request("https://game.test/darkages/sprites/knight_front_anim.png");
    let done;
    worker.events.fetch({ request, respondWith: (promise) => { done = promise; } });
    await done;
    expect(worker.network).toHaveBeenCalledWith(request, { cache: "no-cache" });
    expect(worker.put).toHaveBeenCalled();
  });
});
