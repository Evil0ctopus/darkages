import classData from "../../data/classes.json";
import equipData from "../../data/equipment.json";
import { MAX_PARTY, MAX_NAME, squadOf, canRecruit, hasRecruited, isUnlocked, memberLevel, canLearn, isInnate, knownSkills, classSkills, canLearnPassive, passivesFor, LEVEL_CAP, CAP_XP, PARAGON_XP, PARAGON_STATS, paragonLevel, paragonPoints, paragonBonus } from "../party.js";
import { SLOTS, fitsJob, canSetSecondary, secondarySkills } from "../equip.js";
import { memberStats } from "../battle.js";
import { isDone, questDefs } from "../quests.js";
import { itemName, statText } from "../items.js";
import { ctx } from "./ctx.js";
import { setBonuses, bonusText, SET_DEFS } from "../sets.js";
import { esc, sprite, clsOf, owned, nameOf, costChips, bar, itemIcon, gearLabel, gearText } from "./util.js";

export const STAT_ROWS = [["hp", "HP"], ["atk", "ATK"], ["def", "DEF"], ["move", "MOVE"], ["spd", "SPD"]];

export function skillLine(k) {
  const bits = [k.type, `range ${k.range}`];
  if (k.mult) bits.push(`×${k.mult}`);
  if (k.aoe) bits.push("area");
  if (k.magic) bits.push("magic");
  if (k.status) bits.push(`${k.status.kind.replace("_", " ")} ${k.status.turns}t`);
  return bits.join(" · ");
}

function paragonRows(m) {
  if (memberLevel(m) < LEVEL_CAP) return "";
  const pts = paragonPoints(m);
  const bonus = paragonBonus(m);
  const buttons = Object.entries(PARAGON_STATS).map(([k, st]) => `<button class="small" data-act="paragon" data-stat="${k}" ${pts > 0 ? "" : "disabled"}>${st.label} +${st.per} <small>(now +${bonus[k]})</small></button>`).join(" ");
  return `<div class="group"><h3>Paragon <small>${pts} point${pts === 1 ? "" : "s"} to spend</small></h3><div class="note">Keep earning XP past level ${LEVEL_CAP} for endless paragon levels.</div>${buttons}</div>`;
}

function setRows(m) {
  const rows = setBonuses(m).active.map((a) => {
    const tiers = Object.keys(SET_DEFS[a.id].bonuses).map((n) => `<small class="${a.tiers.includes(Number(n)) ? "plus" : "note"}">(${n}) ${esc(bonusText(SET_DEFS[a.id].bonuses[n]))}</small>`).join(" ");
    return `<div class="row"><div class="info"><b>${esc(a.name)}</b> <small>${a.count}/${a.total} pieces</small><div>${tiers}</div></div></div>`;
  }).join("");
  return rows ? `<h3>Set bonuses</h3>${rows}` : "";
}

export function renderMember(m) {
  const { state } = ctx;
  const cls = clsOf(m.id);
  const lv = memberLevel(m);
  const pl = paragonLevel(m);
  const atCap = lv >= LEVEL_CAP;
  const lo = atCap ? CAP_XP + PARAGON_XP * pl * pl : 50 * (lv - 1) ** 2;
  const hi = atCap ? CAP_XP + PARAGON_XP * (pl + 1) ** 2 : 50 * lv * lv;
  const stats = memberStats({ ...m, asc: state.perks });
  const squad = squadOf(state);
  const inSquad = squad.includes(m.id);
  const squadLocked = (inSquad && squad.length === 1) || (!inSquad && squad.length >= MAX_PARTY);
  const statRows = STAT_ROWS.map(([k, label]) => `<tr><td>${label}</td><td>${stats.base[k]}</td><td class="${stats.gear[k] ? "plus" : ""}">${stats.gear[k] ? `+${stats.gear[k]}` : "–"}</td><td class="${stats.perks[k] ? "plus" : ""}">${stats.perks[k] ? `+${stats.perks[k]}` : "–"}</td><td><b>${stats.total[k]}</b></td></tr>`).join("");

  const slots = SLOTS.map((slot) => {
    const cur = m.equip?.[slot];
    const options = Object.keys(equipData).filter((k) => equipData[k].slot === slot && fitsJob(m.id, k) && owned(k) > 0 && k !== cur);
    const rolled = (state.gear ?? []).filter((g) => equipData[g.base].slot === slot && fitsJob(m.id, g.base));
    const optHtml = options.length || rolled.length
      ? [...rolled.map((g) => `<button class="opt" data-act="equip" data-id="${g.uid}"><b>${gearLabel(g)}</b><small>${esc(gearText(g))}</small></button>`),
        ...options.map((k) => `<button class="opt" data-act="equip" data-id="${k}"><b>${itemIcon(k)}${esc(itemName(k))}</b> ×${owned(k)}<small>${esc(statText(k))}</small></button>`)].join("")
      : `<small class="note">${slot === "weapon" ? `Nothing in your bag fits (${esc(cls.weaponTypes.join("/"))}). Craft one in the Location tab.` : "Nothing in your bag for this slot."}</small>`;
    return `<div class="slot"><div class="slot-name">${slot}</div>
      <div class="equipped ${cur ? "" : "empty"}">${cur ? `<b>${gearLabel(cur)}</b> <small>${esc(gearText(cur))}</small><button class="small" data-act="unequip" data-slot="${slot}">Remove</button>` : "Empty"}</div>
      <div class="opts">${optHtml}</div></div>`;
  }).join("");

  const donors = classData.filter((c) => c.id !== m.id && canSetSecondary(state, m.id, c.id));
  const secOpts = [`<option value="">none</option>`, ...donors.map((c) => `<option value="${c.id}" ${m.secondary === c.id ? "selected" : ""}>${esc(c.name)}</option>`)].join("");
  const lent = secondarySkills(m, state.party);

  const known = new Set(knownSkills(m).map((k) => k.name));
  const branchOf = (k) => k.branch ?? (k.type === "attack" ? (k.status ? "Control" : "Offence") : k.type === "heal" ? "Restoration" : k.type === "buff" ? "Defence" : "Control");
  const skillRow = (k) => {
    const has = known.has(k.name);
    const gate = [k.lv > memberLevel(m) ? `Lv ${k.lv}` : "", k.requires && !known.has(k.requires) ? `needs ${k.requires}` : ""].filter(Boolean).join(", ");
    const action = has ? `<span class="chip ok">${isInnate(k) ? "Innate" : "Learned"}</span>`
      : `<button class="small" data-act="learn" data-name="${esc(k.name)}" ${canLearn(state, m.id, k.name) ? "" : "disabled"}>Learn (${k.jp} JP)</button>`;
    return `<div class="row"><div class="info"><b>${esc(k.name)}</b><small>${esc(skillLine(k))}${gate ? ` · <span class="need">${esc(gate)}</span>` : ""}</small></div>${action}</div>`;
  };
  const all = classSkills(cls);
  const skills = ["Offence", "Defence", "Restoration", "Control"].map((br) => {
    const list = all.filter((k) => branchOf(k) === br);
    return list.length ? `<h4>${br}</h4>${list.map(skillRow).join("")}` : "";
  }).join("");
  const mine = new Set(m.passives ?? []);
  const passiveRow = (p) => {
    const gate = [p.lv > memberLevel(m) ? `Lv ${p.lv}` : "", p.requires && !mine.has(p.requires) ? `needs ${passivesFor(m.id).find((x) => x.id === p.requires)?.name}` : ""].filter(Boolean).join(", ");
    const action = mine.has(p.id) ? `<span class="chip ok">Unlocked</span>`
      : `<button class="small" data-act="learn-passive" data-id="${p.id}" ${canLearnPassive(state, m.id, p.id) ? "" : "disabled"}>Unlock (${p.jp} JP)</button>`;
    return `<div class="row"><div class="info"><b>${esc(p.name)}</b><small>${esc(p.desc)}${gate ? ` · <span class="need">${esc(gate)}</span>` : ""}</small></div>${action}</div>`;
  };
  const passives = ["Offence", "Defence", "Utility", "Job"].map((br) => {
    const list = passivesFor(m.id).filter((p) => p.branch === br);
    return list.length ? `<h4>${br === "Job" ? esc(cls.name) : br}</h4>${list.map(passiveRow).join("")}` : "";
  }).join("");

  return `<div class="member-head">${sprite(m.id, "portrait")}
    <div class="member-main"><label class="rename">Name <input data-change="rename" maxlength="${MAX_NAME}" placeholder="${esc(cls.name)}" value="${esc(m.name ?? "")}" /></label>
      <div><b class="job">${esc(cls.name)}</b> · ${esc(cls.role)} · ${esc(cls.weapon)}</div>
      <div>Level ${lv}${atCap ? ` · Paragon ${pl}` : ""} <small>(${m.xp ?? 0}/${hi} XP)</small></div>${bar((((m.xp ?? 0) - lo) / (hi - lo)))}
      <div>JP: <b>${m.jp ?? 0}</b></div>
      <button data-act="squad" ${squadLocked ? "disabled" : ""}>${inSquad ? "In squad — move to bench" : "On bench — add to squad"}</button></div></div>
    <div class="cols">
      <div class="group"><h3>Stats</h3><table class="stats"><tr><th></th><th>Base</th><th>Gear</th><th>Perks</th><th>Total</th></tr>${statRows}</table>
        <h3>Second job</h3><select data-change="secondary">${secOpts}</select>
        <small class="note">${lent.length ? `Lends: ${esc(lent.map((k) => k.name).join(", "))}` : "Borrow skills from a job that has reached level 2."}</small></div>
      ${paragonRows(m)}<div class="group"><h3>Equipment</h3>${slots}${setRows(m)}</div>
    </div>
    <div class="group"><h3>Skills</h3>${skills}</div>
    <div class="group"><h3>Passive skills</h3><small class="note">Permanent bonuses unlocked with JP. They apply whatever the job is doing.</small>${passives}</div>`;
}

export function recruitCards() {
  const { state } = ctx;
  const rest = classData.filter((c) => !hasRecruited(state, c.id));
  const rank = (c) => (canRecruit(state, c.id) ? 0 : isUnlocked(state, c) ? 1 : 2);
  return [...rest].sort((a, b) => rank(a) - rank(b)).map((c) => {
    let req = "";
    if (!isUnlocked(state, c)) {
      req = c.quest && !isDone(state, c.quest) ? `<span class="chip no">Quest: ${esc(questDefs[c.quest].name)}</span>` : "";
      if (c.unlock && !(state.party ?? []).some((p) => p.id === c.unlock.class && memberLevel(p) >= c.unlock.level)) req += `<span class="chip no">${esc(clsOf(c.unlock.class).name)} Lv ${c.unlock.level}</span>`;
    }
    return `<div class="card ${isUnlocked(state, c) ? "" : "locked"}">${sprite(c.id)}<div class="name">${esc(c.name)}</div><div class="meta">${esc(c.role)} · ${esc(c.weapon)}</div>
      <div class="meta">HP ${c.stats.hp} · ATK ${c.stats.atk} · DEF ${c.stats.def}</div>
      <div class="chips">${req}${costChips(c.cost)}</div>
      <button data-act="recruit" data-id="${c.id}" ${canRecruit(state, c.id) ? "" : "disabled"}>Recruit</button></div>`;
  }).join("");
}

export function renderParty() {
  const { state, ui } = ctx;
  const members = state.party ?? [];
  const squad = squadOf(state);
  if (!ui.recruiting && !members.some((m) => m.id === ui.member)) ui.member = squad[0] ?? members[0]?.id ?? null;
  const roster = members.map((m) => `<button class="roster-item ${!ui.recruiting && m.id === ui.member ? "on" : ""}" data-act="member" data-id="${m.id}">${sprite(m.id)}
    <span><b>${esc(nameOf(m))}</b><small>${esc(clsOf(m.id).name)} · Lv ${memberLevel(m)}</small></span><em>${squad.includes(m.id) ? "SQUAD" : "bench"}</em></button>`).join("");
  const avail = classData.filter((c) => canRecruit(state, c.id)).length;
  const recruitBtn = `<button class="roster-item recruit ${ui.recruiting ? "on" : ""}" data-act="recruit-view"><span><b>＋ Recruit</b><small>${avail ? `${avail} available` : "browse jobs"}</small></span></button>`;
  const member = members.find((m) => m.id === ui.member);
  const main = ui.recruiting || !member ? `<h2>Recruit a job</h2><p class="note">Recruits cost materials. Higher jobs unlock when a base job reaches a level or a quest is done.</p><div class="recruit-grid">${recruitCards()}</div>` : renderMember(member);
  return `<div class="party-layout"><div class="roster"><h3>Party <small>${squad.length}/${MAX_PARTY} in squad</small></h3>${roster}${recruitBtn}</div><div class="member">${main}</div></div>`;
}
