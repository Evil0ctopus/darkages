import classes from "../data/classes.json";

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

export function recruit(state, id, defs = classes) {
  if (!canRecruit(state, id, defs)) return state;
  const cls = defs.find((c) => c.id === id);
  const inventory = { ...state.inventory };
  for (const [k, n] of Object.entries(cls.cost)) inventory[k] -= n;
  return { ...state, inventory, party: [...(state.party ?? []), { id, xp: 0 }] };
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
