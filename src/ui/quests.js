import world from "../../data/locations.json";
import skillData from "../../data/skills.json";
import encounterData from "../../data/encounters.json";
import { achievementDefs, achievementProgress, hasAchievement } from "../achievements.js";
import { canAscend, ascensionBonus, BONUS_PER_ASCENSION } from "../prestige.js";
import { availableQuests, questProgress, canClaim, isDone, questDefs } from "../quests.js";
import { itemName } from "../items.js";
import { ctx } from "./ctx.js";
import { esc, plain } from "./util.js";

// ---- Quests -----------------------------------------------------------------------------
export function renderQuests() {
  const { state } = ctx;
  const ids = availableQuests(state);
  const ending = isDone(state, "ember_drake") ? `<div class="ending">${esc(questDefs.ember_drake.ending)}</div>` : "";
  const rows = ids.map((id) => {
    const q = questDefs[id];
    const objs = questProgress(state, id).map((p) => {
      const o = p.o;
      const label = o.type === "deliver" ? `Deliver ${itemName(o.item)}` : o.type === "defeat" ? `Win: ${encounterData[o.encounter].name}` : o.type === "party" ? "Recruits in party" : `${skillData.skills[o.skill]} level`;
      return `<li class="${p.have >= p.need ? "done" : ""}">${p.have >= p.need ? "✔" : "○"} ${esc(label)} ${p.have}/${p.need}</li>`;
    }).join("");
    const r = q.rewards ?? {};
    const reward = [r.gold && `${r.gold}g`, r.items && plain(r.items), q.unlocks && `unlocks ${q.unlocks}`].filter(Boolean).join(", ");
    return `<div class="quest"><h3>${esc(q.name)}</h3><div class="story">${esc(q.story)}</div><ul>${objs}</ul>
      <div class="note">Turn in at <b>${esc(world.locations[q.at].name)}</b>${reward ? ` · Reward: ${esc(reward)}` : ""}</div>
      <button data-act="claim" data-id="${id}" ${canClaim(state, id) ? "" : "disabled"}>Turn in</button></div>`;
  }).join("");
  const achs = Object.entries(achievementDefs).map(([id, a]) => {
    const p = achievementProgress(state, a);
    const done = hasAchievement(state, id);
    return `<div class="ach ${done ? "done" : ""}"><b>${done ? "🏆" : "○"} ${esc(a.name)}</b><div class="note">${esc(a.desc)}${done ? "" : ` (${p.have}/${p.need})`}</div></div>`;
  }).join("");
  const asc = state.ascensions ?? 0;
  const ascendBox = canAscend(state)
    ? `<div class="ascend-box"><b>Ascend</b> — start a new game with a permanent +${BONUS_PER_ASCENSION * 100}% XP and gold bonus per ascension. Your achievements are kept; everything else resets.
      <div><button class="go" data-act="ascend">Ascend now</button></div></div>`
    : "";
  const bonus = asc ? `<p class="note">Ascensions: ${asc} · battle XP and gold ×${ascensionBonus(state).toFixed(1)}</p>` : "";
  return `<h2>Quests</h2>${ending}${ascendBox}${bonus}${rows || (ending ? "" : `<p class="note">No quests available right now.</p>`)}
    <h2>Achievements</h2><div class="ach-grid">${achs}</div>`;
}
