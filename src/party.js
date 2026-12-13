import classes from "../data/classes.json";

export const memberLevel = (m) => Math.floor(Math.sqrt((m.xp ?? 0) / 50)) + 1;

export const hasRecruited = (state, id) => (state.party ?? []).some((m) => m.id === id);

export function isUnlocked(state, cls) {
  if (!cls.unlock) return true;
  const m = (state.party ?? []).find((p) => p.id === cls.unlock.class);
  return !!m && memberLevel(m) >= cls.unlock.level;
}

export function canRecruit(state, id, defs = classes) {
  const cls = defs.find((c) => c.id === id);
  if (!cls || state.travel || hasRecruited(state, id) || !isUnlocked(state, cls)) return false;
  return Object.entries(cls.cost).every(([k, n]) => (state.inventory?.[k] ?? 0) >= n);
}

export function recruit(state, id, defs = classes) {
  if (!canRecruit(state, id, defs)) return state;
  const cls = defs.find((c) => c.id === id);
  const inventory = { ...state.inventory };
  for (const [k, n] of Object.entries(cls.cost)) inventory[k] -= n;
  return { ...state, inventory, party: [...(state.party ?? []), { id, xp: 0 }] };
}
