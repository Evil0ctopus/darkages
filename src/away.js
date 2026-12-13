export const AWAY_MIN_MS = 60000;

// Compares state before and after offline catch-up. Returns null if nothing worth reporting.
export function summarizeAway(before, after, gapMs) {
  if (gapMs < AWAY_MIN_MS) return null;
  const items = {};
  for (const [k, n] of Object.entries(after.inventory ?? {})) {
    const d = n - (before.inventory?.[k] ?? 0);
    if (d !== 0) items[k] = d;
  }
  const xp = {};
  for (const [k, n] of Object.entries(after.skills ?? {})) {
    const d = n - (before.skills?.[k] ?? 0);
    if (d > 0) xp[k] = d;
  }
  const arrived = before.travel && !after.travel ? after.location : null;
  if (!Object.keys(items).length && !Object.keys(xp).length && !arrived) return null;
  return { gapMs, items, xp, arrived };
}
