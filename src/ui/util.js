import skillData from "../../data/skills.json";
import classData from "../../data/classes.json";
import { skillLevel } from "../gather.js";
import { itemName, ITEM_ICONS, gearText } from "../items.js";
import { baseId, rarityOf } from "../loot.js";
import { ctx } from "./ctx.js";

const BASE = import.meta.env.BASE_URL;
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const sprite = (id, cls = "") => `<img class="${cls}" alt="" src="${BASE}sprites/${id}_front.png" />`;
export const itemIcon = (k) => (ITEM_ICONS.has(k) ? `<img class="item-icon" alt="" src="${BASE}items/${k}.png" />` : "");
export const locIcon = (id) => `<img class="loc-icon" alt="" src="${BASE}locations/${id}.png" />`;
export const badgeIcon = (kind, id) => `<img class="badge-icon" alt="" src="${BASE}${kind}/${id}.png" />`;
// Name (with icon) of a plain id or rolled piece, coloured by rarity.
export const gearLabel = (ref) => `<span class="rar-${rarityOf(ref)}">${itemIcon(baseId(ref))}${esc(itemName(baseId(ref)))}</span>`;
export { gearText };
export const clsOf = (id) => classData.find((c) => c.id === id);
export const owned = (k) => ctx.state.inventory?.[k] ?? 0;
export const nameOf = (m) => m.name ?? clsOf(m.id).name;
export const gold = (n) => `<span class="gold">${n}g</span>`;

// Panels are re-rendered from strings, but only touched when their HTML changes (and never while a field has focus).
export function setHtml(el, html) {
  if (el._sig === html) return;
  if (el.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName)) return;
  el._sig = html;
  el.innerHTML = html;
}

export const chip = (have, need, label, icon = "") => `<span class="chip ${have >= need ? "ok" : "no"}">${icon}${have}/${need} ${esc(label)}</span>`;
export const costChips = (o) => Object.entries(o).map(([k, n]) => chip(owned(k), n, itemName(k), itemIcon(k))).join("");
export const plain = (o) => Object.entries(o).map(([k, n]) => `${n} ${itemName(k)}`).join(", ");
export const levelOf = (skill) => skillLevel(ctx.state.skills?.[skill] ?? 0);
export const reqChip = (skill, lvl) => `<span class="chip ${levelOf(skill) >= lvl ? "ok" : "no"}">${esc(skillData.skills[skill])} Lv ${lvl}</span>`;
export const bar = (frac, cls = "") => `<div class="bar ${cls}"><div style="width:${Math.max(0, Math.min(1, frac)) * 100}%"></div></div>`;
