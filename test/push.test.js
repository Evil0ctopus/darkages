import { describe, it, expect, vi } from "vitest";
import { finishTimes, signature } from "../src/push.js";
import { parseSchedule, handleSchedule, sendDue, keyOf } from "../worker/src/index.js";
import { vapidHeaders, publicKeyOf, b64url } from "../worker/src/vapid.js";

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
});

const fakeKv = () => {
  const map = new Map();
  return { map, put: async (k, v) => void map.set(k, v), delete: async (k) => void map.delete(k), get: async (k) => map.get(k) ?? null, list: async () => ({ keys: [...map.keys()].map((name) => ({ name })), list_complete: true }) };
};
const request = (body, origin = "https://site.test") => new Request("https://push.test/schedule", { method: "POST", headers: { Origin: origin }, body: JSON.stringify(body) });

describe("push worker", () => {
  it("rejects malformed schedules", () => {
    expect(parseSchedule({ endpoint: "http://insecure", alerts: [] }, NOW)).toBeNull();
    expect(parseSchedule({ endpoint: "https://p.test/x", alerts: [{ kind: "nope", at: NOW }] }, NOW)).toBeNull();
    expect(parseSchedule({ endpoint: "https://p.test/x", alerts: [{ kind: "travel", at: NOW + 99 * 86400000 }] }, NOW)).toBeNull();
    expect(parseSchedule({ endpoint: "https://p.test/x", alerts: [{ kind: "travel", at: NOW }, { kind: "travel", at: NOW }] }, NOW)).toBeNull();
  });

  it("stores only the endpoint and times, and only for the allowed origin", async () => {
    const env = { SUBS: fakeKv(), ALLOWED_ORIGIN: "https://site.test" };
    const endpoint = "https://push.example/abc";
    expect((await handleSchedule(request({ endpoint, alerts: [{ kind: "travel", at: NOW + 1000 }] }, "https://evil.test"), env, NOW)).status).toBe(403);
    expect((await handleSchedule(request({ endpoint, alerts: [{ kind: "travel", at: NOW + 1000 }] }), env, NOW)).status).toBe(204);
    expect(JSON.parse(env.SUBS.map.get(await keyOf(endpoint)))).toEqual({ endpoint, alerts: [{ kind: "travel", at: NOW + 1000 }] });
    await handleSchedule(request({ endpoint, alerts: [] }), env, NOW);
    expect(env.SUBS.map.size).toBe(0);
  });

  it("sends a signed, payload-less push once an alert is due and then forgets it", async () => {
    const { privateKey } = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    const jwk = await crypto.subtle.exportKey("jwk", privateKey);
    const env = { SUBS: fakeKv(), VAPID_PRIVATE_JWK: JSON.stringify(jwk), VAPID_SUBJECT: "mailto:ops@example.com" };
    const endpoint = "https://push.example/abc";
    await env.SUBS.put("sub:1", JSON.stringify({ endpoint, alerts: [{ kind: "travel", at: NOW - 1 }, { kind: "craft", at: NOW + 60_000 }] }));
    const send = vi.fn(async () => new Response(null, { status: 201 }));
    expect(await sendDue(env, NOW, send)).toBe(1);
    const [url, init] = send.mock.calls[0];
    expect(url).toBe(endpoint);
    expect(init.body).toBeUndefined();
    expect(init.headers.Authorization).toMatch(/^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=/);
    expect(JSON.parse(env.SUBS.map.get("sub:1")).alerts).toEqual([{ kind: "craft", at: NOW + 60_000 }]);
    send.mockResolvedValueOnce(new Response(null, { status: 410 }));
    await sendDue(env, NOW + 120_000, send);
    expect(env.SUBS.map.size).toBe(0);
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
