import classes from "../data/classes.json";
import tree from "../data/skilltree.json";

export const MAX_PARTY = 4;
export const MAX_NAME = 16;

export const LEVEL_CAP = 30;
export const CAP_XP = 50 * (LEVEL_CAP - 1) ** 2;
export const memberLevel = (m) => Math.min(LEVEL_CAP, Math.floor(Math.sqrt((m.xp ?? 0) / 50)) + 1);

// Past the level cap, XP keeps counting as paragon levels (endless; level n needs PARAGON_XP * n^2 XP past the cap).
// Each paragon level is a point to spend on a stat.
export const PARAGON_XP = 500;
export const paragonLevel = (m) => Math.floor(Math.sqrt(Math.max(0, (m.xp ?? 0) - CAP_XP) / PARAGON_XP));
export const PARAGON_STATS = { hp: { label: "HP", per: 5 }, atk: { label: "ATK", per: 1 }, def: { label: "DEF", per: 1 }, spd: { label: "SPD", per: 0.5 } };
export const paragonSpent = (m) => Object.values(m.paragon ?? {}).reduce((a, b) => a + b, 0);
export const paragonPoints = (m) => paragonLevel(m) - paragonSpent(m);
export const paragonBonus = (m) => Object.fromEntries(Object.entries(PARAGON_STATS).map(([k, s]) => [k, Math.floor((m.paragon?.[k] ?? 0) * s.per)]));

export function spendParagon(state, memberId, stat) {
  const m = (state.party ?? []).find((p) => p.id === memberId);
  if (!m || !PARAGON_STATS[stat] || paragonPoints(m) <= 0) return state;
  return { ...state, party: state.party.map((p) => (p.id === memberId ? { ...p, paragon: { ...p.paragon, [stat]: (p.paragon?.[stat] ?? 0) + 1 } } : p)) };
}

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

const extras = (cls) => tree.extra[cls.id] ?? [];
// Base skills plus the extra skill-tree skills for a job.
export const classSkills = (cls) => [...cls.skills, ...extras(cls)];
export const PASSIVES = tree.passives;
export const passivesFor = (id) => PASSIVES.filter((p) => !p.job || p.job === id);

export function knownSkills(member, defs = classes) {
  const cls = defs.find((c) => c.id === member.id);
  const learned = new Set(member.learned ?? []);
  return cls ? classSkills(cls).filter((k) => isInnate(k) || learned.has(k.name)) : [];
}

const findSkill = (defs, id, name) => {
  const cls = defs.find((c) => c.id === id);
  return cls && classSkills(cls).find((k) => k.name === name);
};

export function canLearn(state, memberId, skillName, defs = classes) {
  const m = (state.party ?? []).find((p) => p.id === memberId);
  const skill = m && findSkill(defs, memberId, skillName);
  return (
    !!skill && !isInnate(skill) && !(m.learned ?? []).includes(skillName) && (m.jp ?? 0) >= skill.jp &&
    memberLevel(m) >= (skill.lv ?? 1) &&
    (!skill.requires || knownSkills(m, defs).some((k) => k.name === skill.requires))
  );
}

export function learnSkill(state, memberId, skillName, defs = classes) {
  if (!canLearn(state, memberId, skillName, defs)) return state;
  const cost = findSkill(defs, memberId, skillName).jp;
  return {
    ...state,
    party: state.party.map((m) => (m.id === memberId ? { ...m, jp: (m.jp ?? 0) - cost, learned: [...(m.learned ?? []), skillName] } : m)),
  };
}

export function canLearnPassive(state, memberId, passiveId) {
  const m = (state.party ?? []).find((p) => p.id === memberId);
  const p = passivesFor(memberId).find((x) => x.id === passiveId);
  return (
    !!m && !!p && !(m.passives ?? []).includes(passiveId) && (m.jp ?? 0) >= p.jp &&
    memberLevel(m) >= (p.lv ?? 1) && (!p.requires || (m.passives ?? []).includes(p.requires))
  );
}

export function learnPassive(state, memberId, passiveId) {
  if (!canLearnPassive(state, memberId, passiveId)) return state;
  const cost = PASSIVES.find((x) => x.id === passiveId).jp;
  return {
    ...state,
    party: state.party.map((m) => (m.id === memberId ? { ...m, jp: (m.jp ?? 0) - cost, passives: [...(m.passives ?? []), passiveId] } : m)),
  };
}

// Summed passive effects: stat bonuses plus perks (regen %, counter %, jp %).
export function passiveTotals(member) {
  const out = { bonus: { hp: 0, atk: 0, def: 0, spd: 0, move: 0 }, perk: { regen: 0, counter: 0, jp: 0 } };
  for (const id of member.passives ?? []) {
    const p = PASSIVES.find((x) => x.id === id);
    if (!p) continue;
    for (const [k, v] of Object.entries(p.bonus ?? {})) out.bonus[k] += v;
    for (const [k, v] of Object.entries(p.perk ?? {})) out.perk[k] += v;
  }
  for (const [k, v] of Object.entries(paragonBonus(member))) out.bonus[k] += v;
  return out;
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
  const ordered = [...squad.map((id) => members.find((m) => m.id === id)), ...members.filter((m) => !squad.includes(m.id))];
  return ordered.map((m) => ({ ...m, asc: state.perks ?? {} })); // ascension perks ride along for memberStats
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
