import { STARTERS, MAX_NAME } from "../party.js";
import { play } from "../audio.js";
import { sprite } from "./util.js";

// Shows the first-hero picker in `el`; calls onPick(classId, name) when the player begins.
export function showHeroSelect(el, onPick) {
  let picked = null;
  el.innerHTML = `<div class="hero-window"><h2>Choose your first hero</h2>
    <p>Every legend starts with one. More recruits join later.</p>
    <div class="hero-grid"></div>
    <label class="hero-name">Name <input maxlength="${MAX_NAME}" placeholder="Hero name" /></label>
    <button class="go" disabled>Begin adventure</button></div>`;
  const grid = el.querySelector(".hero-grid");
  const input = el.querySelector("input");
  const go = el.querySelector(".go");
  for (const cls of STARTERS) {
    const b = document.createElement("button");
    b.className = "hero";
    b.innerHTML = `${sprite(cls.id)}<b>${cls.name}</b><span>${cls.role}</span><small>${cls.weapon}</small>
      <small>HP ${cls.stats.hp} · ATK ${cls.stats.atk} · DEF ${cls.stats.def}</small>`;
    b.onclick = () => {
      picked = cls.id;
      for (const x of grid.children) x.classList.toggle("selected", x === b);
      input.placeholder = cls.name;
      go.disabled = false;
      play("click");
    };
    grid.append(b);
  }
  go.onclick = () => {
    el.hidden = true;
    onPick(picked, input.value);
  };
  el.hidden = false;
}
