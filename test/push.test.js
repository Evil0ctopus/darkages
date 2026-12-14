import { describe, it, expect, vi, afterEach } from "vitest";
import { finishTimes, signature } from "../src/push.js";
import { parseSchedule, handleSchedule, sendDue, Schedule } from "../worker/src/index.js";
import { vapidHeaders, publicKeyOf, b64url } from "../worker/src/vapid.js";
import { OFFLINE_CAP_MS } from "../src/away.js";

const NOW = 1_800_000_000_000;
const recipes = { stew: { durationMs: 10_000, inputs: { fish: 2, salt: 1 } } };

describe("finish times", () => {
  it("covers a trip and a whole crafting batch in real time", () => {
    const state = { travel: { to: "keep", duration: 60_000, elapsed: 15_000 }, craft: { id: "stew", elapsed: 4_000 }, inventory: { fish: 5, salt: 9 } };
    expect(finishTimes(state, NOW, recipes)).toEqual([{ kind: "travel", at: NOW + 45_000 }, { kind: "craft", at: NOW + 3 * 10_000 - 4_000 }]);
    expect(finishTimes({}, NOW, recipes)).toEqual([]);
  });

  it("only changes signature when a finish moves by a minute", () => {
    expect(signature([{ kind: "travel", at: NOW }])).toBe(signature([{ kind: "travel", at: NOW + 5_000 }]));
    expect(signature([{ kind: "travel", at: NOW }])).not.toBe(signature([{ kind: "travel", at: NOW + 120_000 }]));
  });

  it("omits jobs beyond the offline progress cap", () => {
    const defs = { stew: { durationMs: OFFLINE_CAP_MS + 1, inputs: { fish: 1 } } };
    expect(finishTimes({ travel: { duration: OFFLINE_CAP_MS + 1, elapsed: 0 }, craft: { id: "stew", elapsed: 0 } }, NOW, defs)).toEqual([]);
    expect(finishTimes({ craft: { id: "stew", elapsed: 1 } }, NOW, defs)).toEqual([{ kind: "craft", at: NOW + OFFLINE_CAP_MS }]);
  });
});

const fakeStorage = () => {
  const map = new Map();
  return { map, put: async (k, v) => void map.set(k, v), delete: async (k) => void map.delete(k), get: async (k) => map.get(k), setAlarm: vi.fn(async () => {}), deleteAlarm: vi.fn(async () => {}) };
};
const request = (body, origin = "https://site.test") => new Request("https://push.test/schedule", { method: "POST", headers: { Origin: origin }, body: JSON.stringify(body) });
const endpoint = "https://fcm.googleapis.com/fcm/send/abc:xyz";

describe("client synchronization", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  async function client() {
    vi.resetModules();
    vi.stubEnv("VITE_PUSH_URL", "https://push.test");
    vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "YQ");
    vi.stubGlobal("Notification", { permission: "granted" });
    vi.stubGlobal("localStorage", { getItem: () => "1" });
    const sub = { endpoint, unsubscribe: vi.fn().mockResolvedValue(true) };
    vi.stubGlobal("navigator", { serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription: async () => sub } }) } });
    return { ...(await import("../src/push.js")), sub };
  }

  it("sends job starts immediately and throttles failed retries", async () => {
    const { syncPush } = await client();
    const post = vi.fn().mockResolvedValueOnce(new Response(null, { status: 204 })).mockResolvedValueOnce(new Response(null, { status: 500 })).mockResolvedValue(new Response(null, { status: 204 }));
    await syncPush({}, NOW, post);
    const state = { travel: { to: "keep", duration: 60_000, elapsed: 0 } };
    await syncPush(state, NOW + 100, post);
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1].keepalive).toBe(true);
    expect(post.mock.calls[1][1].signal).toBeInstanceOf(AbortSignal);
    await syncPush(state, NOW + 200, post);
    expect(post).toHaveBeenCalledTimes(2);
    state.travel.elapsed = 15_000;
    await syncPush(state, NOW + 15_100, post);
    expect(post).toHaveBeenCalledTimes(3);
    state.travel.elapsed = 30_000;
    await syncPush(state, NOW + 30_100, post);
    expect(post).toHaveBeenCalledTimes(3);
  });

  it("serializes requests and keeps the latest cancellation", async () => {
    const { syncPush } = await client();
    let release, started;
    const sending = new Promise((resolve) => { started = resolve; });
    const post = vi.fn().mockImplementationOnce(() => { started(); return new Promise((resolve) => { release = resolve; }); }).mockResolvedValue(new Response(null, { status: 204 }));
    const first = syncPush({ travel: { to: "keep", duration: 60_000, elapsed: 0 } }, NOW, post);
    await sending;
    syncPush({ travel: { to: "town", duration: 120_000, elapsed: 0 } }, NOW + 100, post);
    syncPush({}, NOW + 200, post);
    release(new Response(null, { status: 204 }));
    await first;
    expect(post).toHaveBeenCalledTimes(2);
    expect(JSON.parse(post.mock.calls[1][1].body).alerts).toEqual([]);
  });

  it("unsubscribes even when server cleanup rejects", async () => {
    const { clearPush, sub } = await client();
    await clearPush(vi.fn().mockRejectedValue(new Error("network")));
    expect(sub.unsubscribe).toHaveBeenCalledOnce();
  });

  it("does not leave synchronization blocked when the service worker is not ready", async () => {
    const { syncPush } = await client();
    vi.useFakeTimers();
    vi.stubGlobal("navigator", { serviceWorker: { ready: new Promise(() => {}) } });
    try {
      const syncing = syncPush({}, NOW, vi.fn());
      await vi.advanceTimersByTimeAsync(10_000);
      expect(await syncing).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

function fakeNamespace(env) {
  const objects = new Map();
  return {
    objects,
    idFromName: (name) => name,
    get(name) {
      if (!objects.has(name)) {
        const storage = fakeStorage();
        let queue = Promise.resolve();
        const state = { storage, blockConcurrencyWhile: (fn) => { queue = queue.then(fn); return queue; } };
        objects.set(name, { storage, object: new Schedule(state, env) });
      }
      const { object } = objects.get(name);
      return { fetch: (url, init) => object.fetch(new Request(url, init)) };
    },
  };
}

describe("push worker", () => {
  it("rejects malformed schedules", () => {
    expect(parseSchedule({ endpoint: "http://insecure", alerts: [] }, NOW)).toBeNull();
    expect(parseSchedule({ endpoint, alerts: [{ kind: "nope", at: NOW }] }, NOW)).toBeNull();
    expect(parseSchedule({ endpoint, alerts: [{ kind: "travel", at: NOW + 99 * 86400000 }] }, NOW)).toBeNull();
    expect(parseSchedule({ endpoint, alerts: [{ kind: "travel", at: NOW }, { kind: "travel", at: NOW }] }, NOW)).toBeNull();
    for (const bad of ["https://evil.test/fcm/send/x", "https://fcm.googleapis.com.evil.test/fcm/send/x", "https://user@fcm.googleapis.com/fcm/send/x", "https://fcm.googleapis.com:444/fcm/send/x", "https://fcm.googleapis.com/other", "https://fcm.googleapis.com/fcm/send/x?redirect=evil"]) {
      expect(parseSchedule({ endpoint: bad, alerts: [] }, NOW)).toBeNull();
    }
    for (const good of [endpoint, "https://updates.push.services.mozilla.com/wpush/v2/abc-123", "https://web.push.apple.com/abc-123"]) {
      expect(parseSchedule({ endpoint: good, alerts: [] }, NOW)).toEqual({ endpoint: good, alerts: [] });
    }
  });

  it("stores only the endpoint and times, and only for the allowed origin", async () => {
    const env = { ALLOWED_ORIGIN: "https://site.test" };
    env.SCHEDULES = fakeNamespace(env);
    expect((await handleSchedule(request({ endpoint, alerts: [{ kind: "travel", at: NOW + 1000 }] }, "https://evil.test"), env, NOW)).status).toBe(403);
    expect((await handleSchedule(request({ endpoint, alerts: [{ kind: "travel", at: NOW + 1000 }] }), env, NOW)).status).toBe(204);
    const { storage } = [...env.SCHEDULES.objects.values()][0];
    expect(storage.map.get("schedule")).toEqual({ endpoint, alerts: [{ kind: "travel", at: NOW + 1000 }] });
    await handleSchedule(request({ endpoint, alerts: [] }), env, NOW);
    expect(storage.map.size).toBe(0);
  });

  it("sends a signed, payload-less push once an alert is due and then forgets it", async () => {
    const { privateKey } = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const jwk = await crypto.subtle.exportKey("jwk", privateKey);
    const env = { VAPID_PRIVATE_JWK: JSON.stringify(jwk), VAPID_SUBJECT: "mailto:ops@example.com" };
    const storage = fakeStorage();
    await storage.put("schedule", { endpoint, alerts: [{ kind: "travel", at: NOW - 1 }, { kind: "craft", at: NOW + 60_000 }] });
    const send = vi.fn(async () => new Response(null, { status: 201 }));
    expect(await sendDue(env, storage, NOW, send)).toBe(true);
    const [url, init] = send.mock.calls[0];
    expect(url).toBe(endpoint);
    expect(init.body).toBeUndefined();
    expect(init.redirect).toBe("manual");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.headers.Authorization).toMatch(/^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=/);
    expect(storage.map.get("schedule").alerts).toEqual([{ kind: "craft", at: NOW + 60_000 }]);
    send.mockResolvedValueOnce(new Response(null, { status: 410 }));
    await sendDue(env, storage, NOW + 120_000, send);
    expect(storage.map.size).toBe(0);
  });

  it("retries network and HTTP failures without affecting other subscriptions", async () => {
    const { privateKey } = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const env = { VAPID_PRIVATE_JWK: JSON.stringify(await crypto.subtle.exportKey("jwk", privateKey)), VAPID_SUBJECT: "mailto:ops@example.com" };
    const first = fakeStorage();
    const second = fakeStorage();
    const schedule = { endpoint, alerts: [{ kind: "travel", at: NOW }] };
    await first.put("schedule", schedule);
    await second.put("schedule", schedule);
    expect(await sendDue(env, first, NOW, vi.fn().mockRejectedValue(new Error("network")))).toBe(false);
    expect(first.map.get("schedule")).toEqual(schedule);
    expect(first.setAlarm).toHaveBeenCalledWith(NOW + 60_000);
    expect(await sendDue(env, second, NOW, vi.fn().mockResolvedValue(new Response(null, { status: 201 })))).toBe(true);
    expect(await sendDue(env, first, NOW + 60_000, vi.fn().mockResolvedValue(new Response(null, { status: 302 })))).toBe(false);
    expect(first.map.get("schedule")).toEqual(schedule);
  });

  it("serializes a replacement against an in-flight delivery", async () => {
    const { privateKey } = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const env = { ALLOWED_ORIGIN: "https://site.test", VAPID_PRIVATE_JWK: JSON.stringify(await crypto.subtle.exportKey("jwk", privateKey)), VAPID_SUBJECT: "mailto:ops@example.com" };
    env.SCHEDULES = fakeNamespace(env);
    await handleSchedule(request({ endpoint, alerts: [{ kind: "travel", at: NOW }] }), env, NOW);
    const { object, storage } = [...env.SCHEDULES.objects.values()][0];
    let release, started;
    const sending = new Promise((resolve) => { started = resolve; });
    vi.stubGlobal("fetch", () => { started(); return new Promise((resolve) => { release = resolve; }); });
    vi.setSystemTime(NOW);
    try {
      const delivery = object.alarm();
      await sending;
      const replacement = handleSchedule(request({ endpoint, alerts: [{ kind: "craft", at: NOW + 60_000 }] }), env, NOW);
      release(new Response(null, { status: 201 }));
      await Promise.all([delivery, replacement]);
      expect(storage.map.get("schedule").alerts).toEqual([{ kind: "craft", at: NOW + 60_000 }]);
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it("signs the VAPID token with the matching public key", async () => {
    const { privateKey } = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const jwk = await crypto.subtle.exportKey("jwk", privateKey);
    const { Authorization } = await vapidHeaders("https://push.example/x", jwk, "mailto:a@b.c", NOW);
    const [, token] = /t=([^,]+),/.exec(Authorization);
    const [h, c, s] = token.split(".");
    const pub = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const sig = Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (ch) => ch.charCodeAt(0));
    expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, sig, new TextEncoder().encode(`${h}.${c}`))).toBe(true);
    expect(JSON.parse(atob(c)).aud).toBe("https://push.example");
    expect(Authorization).toContain(`k=${publicKeyOf(jwk)}`);
    expect(b64url(new Uint8Array([251, 255]))).toBe("-_8");
  });
});
