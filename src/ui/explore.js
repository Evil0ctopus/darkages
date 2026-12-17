import skillData from "../../data/skills.json";
import { canDo } from "../gather.js";
import { squadOf } from "../party.js";
import { FOREST_HEIGHT, FOREST_WIDTH, forestEntrance, forestSpots, nearbyForestSpots } from "../explore.js";
import { ctx } from "./ctx.js";
import { esc, itemIcon, reqChip, sprite } from "./util.js";

export function renderExplore() {
  const { state, ui } = ctx;
  const pos = ui.explore ?? forestEntrance();
  const nearby = nearbyForestSpots(pos);
  const hero = squadOf(state)[0] ?? state.party?.[0]?.id;
  const working = nearby.some((spot) => spot.activity === state.activity?.id);
  const cells = Array.from({ length: FOREST_WIDTH * FOREST_HEIGHT }, (_, i) => {
    const x = i % FOREST_WIDTH;
    const y = Math.floor(i / FOREST_WIDTH);
    const spot = forestSpots.find((s) => s.x === x && s.y === y);
    const player = pos.x === x && pos.y === y;
    return `<div class="explore-cell ${spot ? "resource" : ""} ${spot?.activity === "fish_minnow" ? "pond" : ""}">` +
      (spot ? `<span aria-hidden="true">${spot.icon}</span>` : "") +
      (player && hero ? `<span class="explore-hero ${working ? "working" : ""} ${Date.now() < ui.exploreMovingUntil ? "stepping" : ""}">${sprite(hero)}</span>` : "") +
      `</div>`;
  }).join("");
  const options = nearby.map((spot) => {
    const activity = skillData.activities[spot.activity];
    const running = state.activity?.id === spot.activity;
    return `<div class="row"><div class="info"><b>${itemIcon(Object.keys(activity.yields)[0])}${esc(spot.label)}: ${esc(activity.name)}</b></div>
      ${canDo(state, spot.activity) ? "" : reqChip(activity.skill, activity.levelReq)}
      <button data-act="explore-gather" data-id="${spot.activity}" ${running || canDo(state, spot.activity) ? "" : "disabled"}>${running ? "Stop" : "Start"}</button></div>`;
  }).join("");
  return `<div class="explore">
    <p>Explore Whisperwood with arrow keys, WASD, or the movement buttons. Stand beside a resource to use it.</p>
    <div class="explore-layout"><div class="explore-grid" role="img" aria-label="Whisperwood clearing. Your position: column ${pos.x + 1}, row ${pos.y + 1}.">${cells}</div>
      <div class="explore-side"><div class="explore-controls" aria-label="Movement controls">
        <button data-act="explore-move" data-dir="up" aria-label="Move up">↑</button>
        <button data-act="explore-move" data-dir="left" aria-label="Move left">←</button>
        <button data-act="explore-move" data-dir="down" aria-label="Move down">↓</button>
        <button data-act="explore-move" data-dir="right" aria-label="Move right">→</button>
      </div><div class="explore-nearby" aria-live="polite"><h3>Nearby</h3>${options || "<p>Move beside a tree, herb patch or pond.</p>"}</div></div></div>
    <p class="note">Gathering continues while you explore or are away. Use Stop here or in Gather to stop.</p>
    <button data-act="tab" data-tab="world">Return to world map</button>
  </div>`;
}
