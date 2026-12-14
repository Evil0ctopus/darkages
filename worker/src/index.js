// Cloudflare Worker: stores "finish at" times for subscribed browsers and sends a payload-less Web Push when one is due.
// Bindings: Durable Objects SCHEDULES, var ALLOWED_ORIGIN, secrets VAPID_PRIVATE_JWK (JSON) and VAPID_SUBJECT (mailto: or https: URL).
// Privacy: only the push endpoint and the finish times are stored (no save data, no account, no IP), keyed by a hash of the
// endpoint, and deleted after delivery, expiry, or when the browser unsubscribes.
import { vapidHeaders } from "./vapid.js";

export const KINDS = ["travel", "craft"];
const MAX_AHEAD_MS = 30 * 24 * 3600 * 1000;
const MAX_BODY = 4096;

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const keyOf = async (endpoint) => `sub:${hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint)))}`;

function validEndpoint(endpoint) {
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash || endpoint.length > 1024) return false;
    if (url.hostname === "fcm.googleapis.com") return /^\/fcm\/send\/[\w:-]+$/.test(url.pathname);
    if (url.hostname === "updates.push.services.mozilla.com") return /^\/wpush\/v2\/[\w-]+=*$/.test(url.pathname);
    if (/^[a-z0-9-]+\.push\.apple\.com$/.test(url.hostname)) return /^\/[\w-]+$/.test(url.pathname);
  } catch {}
  return false;
}

// Returns a clean {endpoint, alerts} or null for anything malformed.
export function parseSchedule(body, now = Date.now()) {
  if (typeof body?.endpoint !== "string" || !validEndpoint(body.endpoint) || !Array.isArray(body.alerts) || body.alerts.length > KINDS.length) return null;
  const alerts = [];
  for (const a of body.alerts) {
    if (!KINDS.includes(a?.kind) || !Number.isFinite(a.at) || a.at > now + MAX_AHEAD_MS || alerts.some((x) => x.kind === a.kind)) return null;
    alerts.push({ kind: a.kind, at: Math.max(a.at, now) });
  }
  return { endpoint: body.endpoint, alerts };
}

const cors = (env) => ({ "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN ?? "", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" });
const reply = (env, status, text = "") => new Response(text || null, { status, headers: cors(env) });

export async function handleSchedule(request, env, now = Date.now()) {
  if (request.method === "OPTIONS") return reply(env, 204);
  if (request.method !== "POST" || new URL(request.url).pathname !== "/schedule") return reply(env, 404);
  if (request.headers.get("Origin") !== env.ALLOWED_ORIGIN) return reply(env, 403);
  const raw = await request.text();
  if (raw.length > MAX_BODY) return reply(env, 413);
  let parsed;
  try {
    parsed = parseSchedule(JSON.parse(raw), now);
  } catch {
    parsed = null;
  }
  if (!parsed) return reply(env, 400);
  const key = await keyOf(parsed.endpoint);
  const stub = env.SCHEDULES.get(env.SCHEDULES.idFromName(key));
  const res = await stub.fetch("https://schedule.internal/", { method: "POST", body: JSON.stringify(parsed) });
  if (!res.ok) return reply(env, 502);
  return reply(env, 204);
}

async function saveSchedule(storage, sub) {
  if (!sub?.alerts.length) {
    await storage.delete("schedule");
    await storage.deleteAlarm();
  } else {
    await storage.put("schedule", sub);
    await storage.setAlarm(Math.max(Date.now(), Math.min(...sub.alerts.map((a) => a.at))));
  }
}

// Each object handles one subscription, so a failed delivery cannot block other subscriptions.
export async function sendDue(env, storage, now = Date.now(), send = fetch) {
  let sub = await storage.get("schedule");
  if (!sub) return false;
  if (!validEndpoint(sub.endpoint)) {
    await saveSchedule(storage, null);
    return false;
  }
  sub = { ...sub, alerts: sub.alerts.filter((a) => a.at + 86400_000 >= now) };
  if (!sub.alerts.length) {
    await saveSchedule(storage, null);
    return false;
  }
  if (!sub.alerts.some((a) => a.at <= now)) {
    await saveSchedule(storage, sub);
    return false;
  }
  try {
    const jwk = JSON.parse(env.VAPID_PRIVATE_JWK);
    const res = await send(sub.endpoint, { method: "POST", redirect: "manual", signal: AbortSignal.timeout(10_000), headers: await vapidHeaders(sub.endpoint, jwk, env.VAPID_SUBJECT, now) });
    if (res.status === 404 || res.status === 410) {
      await saveSchedule(storage, null);
      return false;
    }
    if (res.ok) {
      await saveSchedule(storage, { ...sub, alerts: sub.alerts.filter((a) => a.at > now) });
      return true;
    }
  } catch {}
  await storage.put("schedule", sub);
  await storage.setAlarm(now + 60_000);
  return false;
}

export class Schedule {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }

  fetch(request) {
    return this.state.blockConcurrencyWhile(async () => {
      await saveSchedule(this.state.storage, await request.json());
      return new Response(null, { status: 204 });
    });
  }

  alarm() {
    return this.state.blockConcurrencyWhile(() => sendDue(this.env, this.state.storage));
  }
}

export default {
  fetch: (request, env) => handleSchedule(request, env),
};
