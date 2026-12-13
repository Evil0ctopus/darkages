import encounters from "../data/encounters.json";
import { createBattle, activeUnit, reachable, moveUnit, act, endTurn, targetsFor, aiTurn, W, H } from "./battle.js";

const ENEMY_DELAY_MS = 450;

// Renders and drives one battle inside `root`. Calls onFinish(battle) once the player dismisses the result.
export function createBattleUi(root, onFinish) {
  let b = null;
  let mode = null; // null | "move" | skill index
  let timer = null;

  const playerTurn = () => b && !b.result && activeUnit(b).side === "party";

  function highlights() {
    const reach = new Set();
    const targets = new Set();
    if (playerTurn()) {
      const u = activeUnit(b);
      if (mode === "move" && !b.turnState.moved) reachable(b, u.uid).forEach(([x, y]) => reach.add(`${x},${y}`));
      if (typeof mode === "number" && !b.turnState.acted) targetsFor(b, u.uid, u.skills[mode]).forEach((t) => targets.add(t.uid));
    }
    return { reach, targets };
  }

  function unitHtml(u) {
    const token = u.side === "party"
      ? `<img alt="${u.name}" src="/sprites/${u.id}_front.png" />`
      : `<div class="glyph" style="background:${u.color}">${u.glyph}</div>`;
    const pct = Math.max(0, (u.hp / u.maxHp) * 100);
    return `${token}<div class="hp"><div class="${u.side}" style="width:${pct}%"></div></div>`;
  }

  function render() {
    if (!b) {
      root.hidden = true;
      root.innerHTML = "";
      return;
    }
    root.hidden = false;
    const { reach, targets } = highlights();
    const active = activeUnit(b);
    let cells = "";
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const unit = b.units.find((u) => u.hp > 0 && u.x === x && u.y === y);
        const cls = ["cell"];
        if (b.walls.some(([wx, wy]) => wx === x && wy === y)) cls.push("wall");
        if (reach.has(`${x},${y}`)) cls.push("reach");
        if (unit && targets.has(unit.uid)) cls.push("target");
        if (unit && unit.uid === active.uid && !b.result) cls.push("active");
        cells += `<div class="${cls.join(" ")}" data-x="${x}" data-y="${y}">${unit ? unitHtml(unit) : ""}</div>`;
      }
    }

    let controls;
    if (b.result) {
      const enc = encounters[b.encounterId];
      const loot = Object.entries(enc.drops ?? {}).map(([k, n]) => `${n} ${k.replace(/_/g, " ")}`).join(", ") || "none";
      const msg = b.result === "win" ? `Victory! Party gains ${enc.xp} XP. Loot: ${loot}.`
        : b.result === "flee" ? "You fled the battle." : "Defeat. Your party limps back to town.";
      controls = `<p class="result ${b.result}">${msg}</p><button data-do="done">Continue</button>`;
    } else if (playerTurn()) {
      const skillButtons = active.skills
        .map((s, i) => `<button data-do="skill" data-skill="${i}" class="${mode === i ? "active" : ""}" ${b.turnState.acted ? "disabled" : ""}>${s.name} (${s.type === "heal" ? "heal" : "atk"}, rng ${s.range})</button>`)
        .join("");
      controls = `<p><b>${active.name}</b> Lv ${active.level} - HP ${active.hp}/${active.maxHp} | ATK ${active.atk} DEF ${active.def} MOV ${active.move}</p>
        <button data-do="move" class="${mode === "move" ? "active" : ""}" ${b.turnState.moved ? "disabled" : ""}>Move</button>
        ${skillButtons}
        <button data-do="end">End turn</button> <button data-do="flee">Flee</button>`;
    } else {
      controls = `<p>${active.name} is acting...</p>`;
    }

    root.innerHTML = `<h2>${encounters[b.encounterId].name} <small>Round ${b.round}</small></h2>
      <div class="grid" style="grid-template-columns: repeat(${W}, 64px)">${cells}</div>
      <div class="controls">${controls}</div>
      <div class="log">${b.log.slice(-6).map((l) => `<div>${l}</div>`).join("")}</div>`;
  }

  function stepEnemies() {
    clearTimeout(timer);
    if (!b || b.result || activeUnit(b).side !== "enemy") {
      mode = null;
      render();
      return;
    }
    timer = setTimeout(() => {
      b = aiTurn(b);
      render();
      stepEnemies();
    }, ENEMY_DELAY_MS);
  }

  root.addEventListener("click", (e) => {
    if (!b) return;
    const btn = e.target.closest("button");
    if (btn) {
      const what = btn.dataset.do;
      if (what === "done") {
        const finished = b;
        b = null;
        render();
        onFinish(finished);
      } else if (!playerTurn()) {
        return;
      } else if (what === "flee") {
        b = { ...b, result: "flee" };
        render();
      } else if (what === "move") {
        mode = mode === "move" ? null : "move";
        render();
      } else if (what === "skill") {
        const i = Number(btn.dataset.skill);
        mode = mode === i ? null : i;
        render();
      } else if (what === "end") {
        b = endTurn(b);
        mode = null;
        render();
        stepEnemies();
      }
      return;
    }
    const cell = e.target.closest(".cell");
    if (!cell || !playerTurn()) return;
    const x = Number(cell.dataset.x), y = Number(cell.dataset.y);
    if (mode === "move") {
      b = moveUnit(b, x, y);
      mode = null;
    } else if (typeof mode === "number") {
      const target = b.units.find((u) => u.hp > 0 && u.x === x && u.y === y);
      if (target) b = act(b, mode, target.uid);
      mode = null;
    }
    render();
  });

  return {
    isActive: () => !!b,
    start(party, encounterId) {
      b = createBattle(party, encounterId);
      mode = null;
      render();
      stepEnemies();
    },
  };
}
