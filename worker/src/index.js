// Cloudflare Worker: stores "finish at" times for subscribed browsers and sends a payload-less Web Push when one is due.
// Bindings: KV namespace SUBS, var ALLOWED_ORIGIN, secrets VAPID_PRIVATE_JWK (JSON) and VAPID_SUBJECT (mailto: or https: URL).
// Privacy: only the push endpoint and the finish times are stored (no save data, no account, no IP), keyed by a hash of the
// endpoint, expired automatically, and deleted after delivery or when the browser unsubscribes.
import { vapidHeaders } from "./vapid.js";

export const KINDS = ["travel", "craft"];
const MAX_AHEAD_MS = 30 * 24 * 3600 * 1000;
const MAX_BODY = 4096;

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const keyOf = async (endpoint) => `sub:${hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(endpoint)))}`;

// Returns a clean {endpoint, alerts} or null for anything malformed.
export function parseSchedule(body, now = Date.now()) {
  let url;
  try {
    url = new URL(body?.endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || String(body.endpoint).length > 1024 || !Array.isArray(body.alerts) || body.alerts.length > KINDS.length) return null;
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
  if (!parsed.alerts.length) await env.SUBS.delete(key);
  else await env.SUBS.put(key, JSON.stringify(parsed), { expirationTtl: Math.max(60, Math.ceil((Math.max(...parsed.alerts.map((a) => a.at)) - now) / 1000) + 86400) });
  return reply(env, 204);
}

// Runs every minute: pushes every due alert once, then keeps whatever is still pending.
export async function sendDue(env, now = Date.now(), send = fetch) {
  const jwk = JSON.parse(env.VAPID_PRIVATE_JWK);
  let cursor;
  let sent = 0;
  do {
    const page = await env.SUBS.list({ prefix: "sub:", cursor });
    for (const { name } of page.keys) {
      const sub = JSON.parse((await env.SUBS.get(name)) ?? "null");
      if (!sub) continue;
      const due = sub.alerts.filter((a) => a.at <= now);
      if (!due.length) continue;
      const res = await send(sub.endpoint, { method: "POST", headers: await vapidHeaders(sub.endpoint, jwk, env.VAPID_SUBJECT, now) });
      if (res.status === 404 || res.status === 410) {
        await env.SUBS.delete(name); // the browser unsubscribed
        continue;
      }
      if (!res.ok) continue; // retried next minute until the alert's TTL
      sent++;
      const rest = sub.alerts.filter((a) => a.at > now);
      if (rest.length) await env.SUBS.put(name, JSON.stringify({ ...sub, alerts: rest }), { expirationTtl: Math.max(60, Math.ceil((Math.max(...rest.map((a) => a.at)) - now) / 1000) + 86400) });
      else await env.SUBS.delete(name);
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return sent;
}

export default {
  fetch: (request, env) => handleSchedule(request, env),
  scheduled: (_event, env, ctx) => ctx.waitUntil(sendDue(env)),
};
