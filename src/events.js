import eventData from "../data/events.json";

const randIn = (lo, hi, rng) => lo + Math.floor(rng() * (hi - lo + 1));

export const eventDef = (id, defs = eventData) => defs.events[id];

function eligible(state, defs) {
  return Object.entries(defs.events).filter(([, e]) => !e.at || e.at.includes(state.location));
}

function pick(list, rng) {
  const total = list.reduce((n, [, e]) => n + (e.weight ?? 1), 0);
  let r = rng() * total;
  for (const entry of list) {
    r -= entry[1].weight ?? 1;
    if (r < 0) return entry[0];
  }
  return list[list.length - 1][0];
}

// Fires at most one event at a time, only while the player is idle on the map.
export function maybeTrigger(state, now = Date.now(), rng = Math.random, defs = eventData) {
  if (state.event || state.battle || state.travel || !(state.party ?? []).length) return state;
  if (state.nextEventAt == null) return { ...state, nextEventAt: now + randIn(defs.minDelayMs, defs.maxDelayMs, rng) };
  if (now < state.nextEventAt) return state;
  const list = eligible(state, defs);
  if (!list.length) return state;
  return { ...state, event: { id: pick(list, rng) }, nextEventAt: now + randIn(defs.minDelayMs, defs.maxDelayMs, rng) };
}

export function canChoose(state, index, defs = eventData) {
  const c = eventDef(state.event?.id, defs)?.choices[index];
  return !!c && !state.event.result && (state.gold ?? 0) >= (c.cost ?? 0);
}

export function chooseEvent(state, index, rng = Math.random, defs = eventData) {
  if (!canChoose(state, index, defs)) return state;
  const c = eventDef(state.event.id, defs).choices[index];
  let gold = (state.gold ?? 0) - (c.cost ?? 0);
  const inventory = { ...state.inventory };
  const won = c.chance == null || rng() < c.chance;
  let text = c.text;
  if (won) {
    gold += c.gold ?? 0;
    for (const [k, n] of Object.entries(c.items ?? {})) inventory[k] = (inventory[k] ?? 0) + n;
  } else {
    gold = Math.max(0, gold + (c.failGold ?? 0));
    text = c.failText ?? "Nothing comes of it.";
  }
  return { ...state, gold, inventory, event: { ...state.event, result: text, won, gained: won ? { gold: c.gold ?? 0, items: c.items ?? {} } : { gold: c.failGold ?? 0, items: {} } } };
}

export const dismissEvent = (state) => ({ ...state, event: null });
