// Permanent ascension perks. Each ascension earns one point; every rank costs one point and perks survive ascending.
export const PERKS = {
  vigor: { name: "Vigor", desc: "+5% party max HP per rank", per: 0.05, max: 5 },
  might: { name: "Might", desc: "+4% party ATK per rank", per: 0.04, max: 5 },
  fortune: { name: "Fortune", desc: "+10% battle gold per rank", per: 0.1, max: 5 },
  gatherer: { name: "Gatherer", desc: "Gathering is 5% faster per rank", per: 0.05, max: 5 },
  lucky: { name: "Lucky Hands", desc: "Crafted gear rolls better rarity (+20% odds per rank)", per: 0.2, max: 5 },
  headstart: { name: "Head Start", desc: "Begin each ascension with 150 gold per rank", per: 150, max: 5 },
};

export const perkRank = (perks, id) => perks?.[id] ?? 0;
// Total effect of a perk (a fraction, or gold for headstart).
export const perkValue = (perks, id) => perkRank(perks, id) * PERKS[id].per;
export const perksSpent = (state) => Object.values(state.perks ?? {}).reduce((a, b) => a + b, 0);
export const perkPoints = (state) => (state.ascensions ?? 0) - perksSpent(state);

export const canBuyPerk = (state, id) => !!PERKS[id] && perkPoints(state) > 0 && perkRank(state.perks, id) < PERKS[id].max;

export function buyPerk(state, id) {
  if (!canBuyPerk(state, id)) return state;
  return { ...state, perks: { ...state.perks, [id]: perkRank(state.perks, id) + 1 } };
}
