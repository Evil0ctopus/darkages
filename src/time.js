// Timestamp-based progress. Never rely on setInterval ticks: background tabs are throttled.
// A speed multiplier scales game time; changing it mid-trip is safe because progress is accumulated.

import { progressActivity } from "./gather.js";
import { progressCraft } from "./craft.js";

export function startTrip(state, to, durationMs, now = Date.now()) {
  return { ...state, activity: null, craft: null, travel: { to, duration: durationMs, elapsed: 0 }, lastTick: now };
}

// Gaps longer than offlineGapMs (tab closed) run at 1x so boosts don't stack offline.
export function advance(state, now = Date.now(), { offlineGapMs = 5000 } = {}) {
  const dt = Math.max(0, now - state.lastTick);
  const scaled = dt * (dt > offlineGapMs ? 1 : state.speed);
  const next = { ...state, lastTick: now };
  if (!state.travel) return progressCraft(progressActivity(next, scaled), scaled);
  const elapsed = state.travel.elapsed + scaled;
  if (elapsed >= state.travel.duration) {
    return { ...next, location: state.travel.to, travel: null };
  }
  return { ...next, travel: { ...state.travel, elapsed } };
}

export function travelProgress(state) {
  if (!state.travel) return null;
  const { elapsed, duration } = state.travel;
  return { fraction: Math.min(1, elapsed / duration), remainingMs: Math.max(0, duration - elapsed) };
}

export function formatDuration(ms) {
  const s = Math.ceil(ms / 1000);
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
}
