export const AWAY_MIN_MS = 60000;
export const OFFLINE_CAP_MS = 12 * 3600 * 1000;

// Offline progress is credited for at most OFFLINE_CAP_MS; `capped` tells the UI time was dropped.
export function offlineWindow(lastTick, now, cap = OFFLINE_CAP_MS) {
  const credited = Math.min(now, lastTick + cap);
  return { credited, capped: now - lastTick > cap };
}

// Compares state before and after offline catch-up. Returns null if nothing worth reporting.
export function summarizeAway(before, after, gapMs, capped = false) {
  if (gapMs < AWAY_MIN_MS) return null;
  const gold = (after.gold ?? 0) - (before.gold ?? 0);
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
  const crafted = !!before.craft && !after.craft;
  if (!Object.keys(items).length && !Object.keys(xp).length && !arrived && !gold) return null;
  return { gapMs, items, xp, arrived, gold, capped, crafted };
}
