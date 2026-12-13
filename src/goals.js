// Rotating time-based goals. Progress is the growth of monotonic counters since the period began,
// so nothing has to be tracked while playing. Days and weeks are UTC; weeks start on Monday.
export const DAY_MS = 86_400_000;
export const dayIndex = (now) => Math.floor(now / DAY_MS);
export const weekIndex = (now) => Math.floor((dayIndex(now) + 3) / 7);

export const METRICS = {
  wins: { label: "Win battles", unit: 3, read: (s) => s.stats?.battles ?? 0 },
  skillXp: { label: "Earn skill XP", unit: 200, read: (s) => Object.values(s.skills ?? {}).reduce((a, b) => a + b, 0) },
  partyXp: { label: "Earn hero XP", unit: 300, read: (s) => (s.party ?? []).reduce((a, m) => a + (m.xp ?? 0), 0) },
};

const DAILY_SCALE = [1, 1.5, 2];
const PERIODS = {
  daily: { scale: 1, gold: 60, label: "Daily" },
  weekly: { scale: 5, gold: 400, label: "Weekly", items: { rift_key: 1 } },
};

const readAll = (state) => Object.fromEntries(Object.entries(METRICS).map(([k, m]) => [k, m.read(state)]));

// Starts a new day and/or week when the clock moved on. Returns the same object when nothing changed.
export function ensureGoals(state, now = Date.now()) {
  const day = dayIndex(now);
  const week = weekIndex(now);
  const g = state.goals;
  if (g && g.day === day && g.week === week) return state;
  const counters = readAll(state);
  const keepWeek = g && g.week === week;
  return {
    ...state,
    goals: {
      day, week,
      base: { daily: counters, weekly: keepWeek ? g.base.weekly : counters },
      claimed: (g?.claimed ?? []).filter((id) => keepWeek && id.startsWith("weekly:")),
    },
  };
}

const targetOf = (period, metric, day) => Math.round(METRICS[metric].unit * PERIODS[period].scale * (period === "daily" ? DAILY_SCALE[day % DAILY_SCALE.length] : 1));

export function goalList(state) {
  const g = state.goals;
  if (!g) return [];
  const now = readAll(state);
  return Object.keys(PERIODS).flatMap((period) => Object.keys(METRICS).map((metric) => {
    const need = targetOf(period, metric, g.day);
    const have = Math.min(need, Math.max(0, now[metric] - (g.base[period][metric] ?? 0)));
    const gold = Math.round(PERIODS[period].gold * (need / (METRICS[metric].unit * PERIODS[period].scale)));
    const id = `${period}:${metric}`;
    return { id, period, metric, label: `${METRICS[metric].label}`, need, have, gold, items: PERIODS[period].items ?? null, claimed: g.claimed.includes(id), done: have >= need };
  }));
}

export function claimGoal(state, id) {
  const goal = goalList(state).find((x) => x.id === id);
  if (!goal || !goal.done || goal.claimed) return state;
  const inventory = { ...state.inventory };
  for (const [k, n] of Object.entries(goal.items ?? {})) inventory[k] = (inventory[k] ?? 0) + n;
  return { ...state, gold: (state.gold ?? 0) + goal.gold, inventory, goals: { ...state.goals, claimed: [...state.goals.claimed, id] } };
}

export const unclaimedGoals = (state) => goalList(state).filter((g) => g.done && !g.claimed).length;
