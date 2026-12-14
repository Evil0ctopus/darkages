// Closed-tab alerts via Web Push. Needs the push worker in worker/ (see worker/README.md); the build opts in with
// VITE_PUSH_URL (worker URL) and VITE_VAPID_PUBLIC_KEY. Without them everything here is a no-op and local alerts still work.
import { notifyEnabled } from "./notify.js";
import { OFFLINE_CAP_MS } from "./away.js";
import data from "../data/recipes.json";

const env = import.meta.env ?? {};
const MIN_GAP_MS = 15_000;
const REQUEST_TIMEOUT_MS = 10_000;

export const pushConfigured = () => !!(env.VITE_PUSH_URL && env.VITE_VAPID_PUBLIC_KEY);

// Real time (1x, which is how a closed tab progresses) until each running job completes.
export function finishTimes(state, now = Date.now(), defs = data.recipes) {
  const out = [];
  if (state.travel && state.travel.duration - state.travel.elapsed <= OFFLINE_CAP_MS) out.push({ kind: "travel", at: now + Math.max(0, state.travel.duration - state.travel.elapsed) });
  const r = state.craft && defs[state.craft.id];
  if (r) {
    // The running cycle is already paid for; every further cycle needs a full set of inputs.
    const more = Math.min(...Object.entries(r.inputs).map(([k, n]) => Math.floor((state.inventory?.[k] ?? 0) / n)));
    const remaining = Math.max(0, (1 + more) * r.durationMs - state.craft.elapsed);
    if (remaining <= OFFLINE_CAP_MS) out.push({ kind: "craft", at: now + remaining });
  }
  return out;
}

// Minute-level signature so a speed-up or small drift does not re-send the schedule on every frame.
export const signature = (alerts) => alerts.map((a) => `${a.kind}@${Math.round(a.at / 60_000)}`).join();

const toKey = (b64) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function subscription() {
  const reg = await serviceWorkerReady();
  if (!reg?.pushManager) return null;
  return (await reg.pushManager.getSubscription()) ?? reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(env.VITE_VAPID_PUBLIC_KEY) });
}

async function serviceWorkerReady() {
  let timer;
  try {
    return await Promise.race([
      navigator.serviceWorker?.ready,
      new Promise((resolve) => { timer = setTimeout(resolve, REQUEST_TIMEOUT_MS); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

const requestOptions = (endpoint, alerts) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ endpoint, alerts }),
  keepalive: true,
  signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
});

let lastSig = null;
let lastJob = null;
let lastAttempt = -Infinity;
let lastAttemptJob = null;
let pending = [];
let running = null;
let previous = {};
let generation = 0;

async function drain() {
  let sent = false;
  while (pending.length) {
    const item = pending.shift();
    if (item.clear) {
      try {
        const sub = await (await serviceWorkerReady())?.pushManager?.getSubscription();
        if (sub) {
          try {
            await item.post(`${env.VITE_PUSH_URL}/schedule`, requestOptions(sub.endpoint, []));
          } finally {
            await sub.unsubscribe();
          }
        }
      } catch {}
      lastSig = null;
      lastJob = null;
      lastAttempt = -Infinity;
      lastAttemptJob = null;
      continue;
    }
    const { alerts, sig, job, now, post } = item;
    if ((sig === lastSig && job === lastJob) || (job === lastAttemptJob && now - lastAttempt < MIN_GAP_MS)) continue;
    lastAttempt = now;
    lastAttemptJob = job;
    try {
      const sub = await subscription();
      if (!sub) continue;
      const res = await post(`${env.VITE_PUSH_URL}/schedule`, requestOptions(sub.endpoint, alerts));
      if (!res.ok) continue;
      lastSig = sig;
      lastJob = job;
      sent = true;
    } catch {}
  }
  return sent;
}

function enqueue(item) {
  if (item.clear) pending = [item];
  else if (pending.at(-1)?.clear) pending.push(item);
  else if (pending.length) pending[pending.length - 1] = item;
  else pending.push(item);
  if (!running) running = (async () => {
    await Promise.resolve();
    let sent = false;
    do { sent = await drain() || sent; } while (pending.length);
    running = null;
    return sent;
  })();
  return running;
}

// Call whenever state changes; the latest state is sent after any request already in flight.
export function syncPush(state, now = Date.now(), post = fetch) {
  if (!pushConfigured() || !notifyEnabled()) return Promise.resolve(false);
  const alerts = finishTimes(state, now);
  if ((state.travel && previous.travel && state.travel.elapsed < previous.travel.elapsed)
    || (state.craft && previous.craft && state.craft.elapsed < previous.craft.elapsed)) generation++;
  previous = { travel: state.travel && { ...state.travel }, craft: state.craft && { ...state.craft } };
  const job = JSON.stringify([state.travel && [state.travel.to, state.travel.duration], state.craft?.id, alerts.map((a) => a.kind), generation]);
  return enqueue({ alerts, sig: signature(alerts), job, now, post });
}

// Turning alerts off removes the schedule and the subscription.
export function clearPush(post = fetch) {
  if (!pushConfigured()) return;
  return enqueue({ clear: true, post });
}
