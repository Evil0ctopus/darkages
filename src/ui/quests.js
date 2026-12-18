import world from "../../data/locations.json";
import skillData from "../../data/skills.json";
import encounterData from "../../data/encounters.json";
import { achievementDefs, achievementProgress, hasAchievement } from "../achievements.js";
import { PERKS, perkRank, perkPoints, canBuyPerk } from "../perks.js";
import { canAscend, ascensionBonus, BONUS_PER_ASCENSION } from "../prestige.js";
import { availableQuests, questProgress, canClaim, isDone, questDefs } from "../quests.js";
import { itemName } from "../items.js";
import { questObjectiveTip, questTurnInRoute } from "../questGuidance.js";
import { ctx } from "./ctx.js";
import { goalList } from "../goals.js";
import { esc, plain, bar, gold, badgeIcon } from "./util.js";

// ---- Quests -----------------------------------------------------------------------------
export function renderQuests() {
  const { state } = ctx;
  const ids = availableQuests(state);
  const ending = isDone(state, "ember_drake") ? `<div class="ending">${esc(questDefs.ember_drake.ending)}</div>` : "";
  const rows = ids.map((id) => {
    const q = questDefs[id];
    const objs = questProgress(state, id).map((p) => {
      const o = p.o;
      const label = o.type === "deliver" ? `Deliver ${itemName(o.item)}` : o.type === "defeat" ? `Win: ${encounterData[o.encounter].name}` : o.type === "party" ? "Heroes in party" : `${skillData.skills[o.skill]} level`;
      const tip = questObjectiveTip(state, o, p.need - p.have);
      return `<li class="${p.have >= p.need ? "done" : ""}">${p.have >= p.need ? "✔" : "○"} ${esc(label)} ${p.have}/${p.need}${tip ? `<small class="note quest-tip">${esc(tip)}</small>` : ""}</li>`;
    }).join("");
    const r = q.rewards ?? {};
    const reward = [r.gold && `${r.gold}g`, r.items && plain(r.items), q.unlocks && `unlocks ${q.unlocks}`].filter(Boolean).join(", ");
    return `<div class="quest"><h3>${esc(q.name)}</h3><div class="story">${esc(q.story)}</div><ul>${objs}</ul>
      <div class="note">Turn in at <b>${esc(world.locations[q.at].name)}</b> · Route: ${esc(questTurnInRoute(state, q.at))}${reward ? ` · Reward: ${esc(reward)}` : ""}</div>
      <button data-act="claim" data-id="${id}" ${canClaim(state, id) ? "" : "disabled"}>Turn in</button></div>`;
  }).join("");
  const achs = Object.entries(achievementDefs).map(([id, a]) => {
    const p = achievementProgress(state, a);
    const done = hasAchievement(state, id);
    return `<div class="ach ${done ? "done" : ""}">${badgeIcon("achievements", id)}<div><b>${done ? "🏆" : "○"} ${esc(a.name)}</b><div class="note">${esc(a.desc)}${done ? "" : ` (${p.have}/${p.need})`}</div></div></div>`;
  }).join("");
  const goalRow = (g) => `<div class="row ${g.claimed ? "active" : ""}"><div class="info"><b>${esc(g.label)}: ${g.have}/${g.need}</b>
      <small>${gold(g.gold)}${g.items ? ` + ${esc(plain(g.items))}` : ""}</small>${bar(g.have / g.need)}</div>
      <button class="small" data-act="goal" data-id="${g.id}" ${g.done && !g.claimed ? "" : "disabled"}>${g.claimed ? "Claimed" : "Claim"}</button></div>`;
  const goals = goalList(state);
  const goalBox = goals.length ? ["daily", "weekly"].map((p) => `<div class="group"><h3>${p === "daily" ? "Daily goals" : "Weekly goals"} <small>${p === "daily" ? "reset at 00:00 UTC" : "reset Monday 00:00 UTC"}</small></h3>${goals.filter((g) => g.period === p).map(goalRow).join("")}</div>`).join("") : "";
  const asc = state.ascensions ?? 0;
  const ascendBox = canAscend(state)
    ? `<div class="ascend-box"><b>Ascend</b> — start a new game with a permanent +${BONUS_PER_ASCENSION * 100}% XP and gold bonus per ascension. You earn an ascension perk point; achievements and perks are kept, everything else resets.
      <div><button class="go" data-act="ascend">Ascend now</button></div></div>`
    : "";
  const perkRows = asc ? Object.entries(PERKS).map(([id, p]) => `<div class="row">${badgeIcon("perks", id)}<div class="info"><b>${esc(p.name)}</b> <small>rank ${perkRank(state.perks, id)}/${p.max} · ${esc(p.desc)}</small></div>
      <button class="small" data-act="perk" data-id="${id}" ${canBuyPerk(state, id) ? "" : "disabled"}>Rank up</button></div>`).join("") : "";
  const perkBox = asc ? `<div class="group"><h3>Ascension perks <small>${perkPoints(state)} point${perkPoints(state) === 1 ? "" : "s"} · 1 per ascension</small></h3>${perkRows}</div>` : "";
  const bonus = asc ? `<p class="note">Ascensions: ${asc} · battle XP and gold ×${ascensionBonus(state).toFixed(1)}</p>` : "";
  return `<h2>Goals</h2>${goalBox}<h2>Quests</h2>${ending}${ascendBox}${bonus}${perkBox}${rows || (ending ? "" : `<p class="note">No quests available right now.</p>`)}
    <h2>Achievements</h2><div class="ach-grid">${achs}</div>`;
}
