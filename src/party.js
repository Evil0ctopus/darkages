import classes from "../data/classes.json";

export const MAX_PARTY = 4;
export const MAX_NAME = 16;

export const memberLevel = (m) => Math.floor(Math.sqrt((m.xp ?? 0) / 50)) + 1;

export const hasRecruited = (state, id) => (state.party ?? []).some((m) => m.id === id);

export function isUnlocked(state, cls) {
  if (cls.quest && !(state.quests?.done ?? []).includes(cls.quest)) return false;
  if (!cls.unlock) return true;
  const m = (state.party ?? []).find((p) => p.id === cls.unlock.class);
  return !!m && memberLevel(m) >= cls.unlock.level;
}

export function canRecruit(state, id, defs = classes) {
  const cls = defs.find((c) => c.id === id);
  if (!cls || state.travel || hasRecruited(state, id) || !isUnlocked(state, cls)) return false;
  return Object.entries(cls.cost).every(([k, n]) => (state.inventory?.[k] ?? 0) >= n);
}

export const STARTERS = classes.filter((c) => !c.unlock && !c.quest);

// The first hero is free: pick any starter job when the party is empty.
export function chooseHero(state, id, name = "", defs = classes) {
  const cls = defs.find((c) => c.id === id);
  if ((state.party ?? []).length || !cls || cls.unlock || cls.quest) return state;
  const next = { ...state, party: [{ id, xp: 0 }] };
  return renameMember(next, id, name);
}

export function recruit(state, id, defs = classes) {
  if (!canRecruit(state, id, defs)) return state;
  const cls = defs.find((c) => c.id === id);
  const inventory = { ...state.inventory };
  for (const [k, n] of Object.entries(cls.cost)) inventory[k] -= n;
  const squad = state.squad && state.squad.length < MAX_PARTY ? { squad: [...state.squad, id] } : {};
  return { ...state, ...squad, inventory, party: [...(state.party ?? []), { id, xp: 0 }] };
}

// Skills without a `jp` cost are innate; the rest are learned by spending job points (JP) earned in battle.
export const isInnate = (skill) => skill.jp === undefined;

export function knownSkills(member, defs = classes) {
  const cls = defs.find((c) => c.id === member.id);
  const learned = new Set(member.learned ?? []);
  return cls ? cls.skills.filter((k) => isInnate(k) || learned.has(k.name)) : [];
}

export function canLearn(state, memberId, skillName, defs = classes) {
  const m = (state.party ?? []).find((p) => p.id === memberId);
  const skill = m && defs.find((c) => c.id === memberId)?.skills.find((k) => k.name === skillName);
  return !!skill && !isInnate(skill) && !(m.learned ?? []).includes(skillName) && (m.jp ?? 0) >= skill.jp;
}

export function learnSkill(state, memberId, skillName, defs = classes) {
  if (!canLearn(state, memberId, skillName, defs)) return state;
  const cost = defs.find((c) => c.id === memberId).skills.find((k) => k.name === skillName).jp;
  return {
    ...state,
    party: state.party.map((m) => (m.id === memberId ? { ...m, jp: (m.jp ?? 0) - cost, learned: [...(m.learned ?? []), skillName] } : m)),
  };
}

// Squad: up to MAX_PARTY recruited jobs that fight, in spawn order. Unset means the first recruits.
export function squadOf(state) {
  const ids = (state.party ?? []).map((m) => m.id);
  const chosen = state.squad ? state.squad.filter((id) => ids.includes(id)) : ids;
  return chosen.slice(0, MAX_PARTY);
}

export function toggleSquad(state, id) {
  if (!hasRecruited(state, id)) return state;
  const squad = squadOf(state);
  if (squad.includes(id)) return squad.length > 1 ? { ...state, squad: squad.filter((s) => s !== id) } : state;
  return squad.length < MAX_PARTY ? { ...state, squad: [...squad, id] } : state;
}

// Squad members first (they fill the battle slots), then the rest so secondary jobs can still borrow from them.
export function battleParty(state) {
  const squad = squadOf(state);
  const members = state.party ?? [];
  return [...squad.map((id) => members.find((m) => m.id === id)), ...members.filter((m) => !squad.includes(m.id))];
}

export function renameMember(state, id, name) {
  const clean = String(name ?? "").replace(/[<>&"']/g, "").trim().slice(0, MAX_NAME);
  if (!hasRecruited(state, id)) return state;
  return { ...state, party: state.party.map((m) => {
    if (m.id !== id) return m;
    const { name: _old, ...rest } = m;
    return clean ? { ...rest, name: clean } : rest;
  }) };
}
