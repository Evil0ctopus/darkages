// Closed-tab alerts via Web Push. Needs the push worker in worker/ (see worker/README.md); the build opts in with
// VITE_PUSH_URL (worker URL) and VITE_VAPID_PUBLIC_KEY. Without them everything here is a no-op and local alerts still work.
import { notifyEnabled } from "./notify.js";
import data from "../data/recipes.json";

const env = import.meta.env ?? {};
const MIN_GAP_MS = 15_000;

export const pushConfigured = () => !!(env.VITE_PUSH_URL && env.VITE_VAPID_PUBLIC_KEY);

// Real time (1x, which is how a closed tab progresses) until each running job completes.
export function finishTimes(state, now = Date.now(), defs = data.recipes) {
  const out = [];
  if (state.travel) out.push({ kind: "travel", at: now + Math.max(0, state.travel.duration - state.travel.elapsed) });
  const r = state.craft && defs[state.craft.id];
  if (r) {
    // The running cycle is already paid for; every further cycle needs a full set of inputs.
    const more = Math.min(...Object.entries(r.inputs).map(([k, n]) => Math.floor((state.inventory?.[k] ?? 0) / n)));
    out.push({ kind: "craft", at: now + Math.max(0, (1 + more) * r.durationMs - state.craft.elapsed) });
  }
  return out;
}

// Minute-level signature so a speed-up or small drift does not re-send the schedule on every frame.
export const signature = (alerts) => alerts.map((a) => `${a.kind}@${Math.round(a.at / 60_000)}`).join();

const toKey = (b64) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function subscription() {
  const reg = await navigator.serviceWorker?.ready;
  if (!reg?.pushManager) return null;
  return (await reg.pushManager.getSubscription()) ?? reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(env.VITE_VAPID_PUBLIC_KEY) });
}

let lastSig = null;
let lastSent = 0;

// Call whenever state changes; sends the worker the current finish times when they changed. Returns true if a request was made.
export async function syncPush(state, now = Date.now(), post = fetch) {
  if (!pushConfigured() || !notifyEnabled()) return false;
  const alerts = finishTimes(state, now);
  const sig = signature(alerts);
  if (sig === lastSig || (alerts.length && now - lastSent < MIN_GAP_MS)) return false;
  try {
    const sub = await subscription();
    if (!sub) return false;
    await post(`${env.VITE_PUSH_URL}/schedule`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, alerts }) });
    lastSig = sig;
    lastSent = now;
    return true;
  } catch {
    return false;
  }
}

// Turning alerts off removes the schedule and the subscription.
export async function clearPush(post = fetch) {
  if (!pushConfigured()) return;
  try {
    const sub = await (await navigator.serviceWorker?.ready)?.pushManager?.getSubscription();
    if (!sub) return;
    await post(`${env.VITE_PUSH_URL}/schedule`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint, alerts: [] }) });
    await sub.unsubscribe();
    lastSig = null;
  } catch {}
}
