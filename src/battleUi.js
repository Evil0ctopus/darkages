import { play } from "./audio.js";
import { battleSounds } from "./battleSounds.js";
import encounters from "../data/encounters.json";
import { jpReward, goldReward, heightAt, zoneAt, facingOf, flankOf, skillValue, createBattle, activeUnit, reachable, moveUnit, act, endTurn, targetsFor, effAtk, effDef, W, H } from "./battle.js";
import { aiTurn } from "./battleAi.js";

const encOf = (b) => b.enc ?? encounters[b.encounterId];

const ENEMY_DELAY_MS = 450;

const STATUS_ICON = { atk_up: "ATK+", atk_down: "ATK-", def_up: "DEF+", def_down: "DEF-", poison: "PSN", regen: "RGN", stun: "STN" };
const skillLabel = (s) => [{ heal: "heal", buff: "buff", debuff: "debuff" }[s.type] ?? "atk", s.aoe && "area", s.status && s.type === "attack" && s.status.kind.replace("_", " ")].filter(Boolean).join(", ");
const ARROWS = { "1,0": "\u2192", "-1,0": "\u2190", "0,1": "\u2193", "0,-1": "\u2191" };
// Every job has an `{id}_attack.png` pose (tools/slice_attacks.py) shown while the unit attacks.
const ATTACK_ART = new Set(["knight", "archer", "monk", "thief", "black_mage", "white_healer", "lancer", "alchemist", "paladin", "ninja", "berserker", "sage", "duelist", "chronomancer", "conjurer", "minstrel", "earthshaper", "seer", "warden", "hexer", "ranger", "druid", "gladiator", "artificer"]);
const animOf = (e) => (e.cls === "hit" ? "anim-hit" : e.lunge ? "anim-attack" : "anim-idle");
// Stagger idle loops so units don't breathe in lockstep.
const idleDelay = (uid) => -((uid.split("").reduce((n, c) => n + c.charCodeAt(0), 0) % 12) / 10);
const badges = (u) => (u.statuses ?? []).map((st) => `<i class="st ${st.kind}">${STATUS_ICON[st.kind]}${st.turns}</i>`).join("");

// Renders and drives one battle inside `root`. Calls onFinish(battle) once the player dismisses the result.
export function createBattleUi(root, onFinish, onChange = () => {}) {
  let b = null;
  let mode = null; // null | "move" | skill index
  let timer = null;
  let shown = null; // last battle state rendered, used to diff for animations
  let fx = { units: new Map(), dead: [] };
  let cursor = { x: 0, y: 0 }; // keyboard position on the grid

  // Compares two battle states to decide which tokens flash, lunge, float numbers or fade out.
  function diffFx(prev, next) {
    const out = { units: new Map(), dead: [] };
    if (!prev || prev.encounterId !== next.encounterId) return out;
    const attacker = activeUnit(prev);
    let hurt = false;
    for (const u of next.units) {
      const old = prev.units.find((x) => x.uid === u.uid);
      if (old && u.hp > 0 && (old.x !== u.x || old.y !== u.y)) {
        out.units.set(u.uid, { walk: `--dx:${(old.x - u.x) * 64}px;--dy:${(old.y - u.y) * 64}px` });
      }
      if (!old || old.hp === u.hp) continue;
      const delta = u.hp - old.hp;
      out.units.set(u.uid, { cls: delta < 0 ? "hit" : "healed", text: delta < 0 ? `${delta}` : `+${delta}` });
      if (delta < 0) hurt = true;
      if (old.hp > 0 && u.hp <= 0) out.dead.push(old);
    }
    if (hurt && attacker) out.units.set(attacker.uid, { ...(out.units.get(attacker.uid) ?? {}), lunge: attacker.side });
    return out;
  }

  function playFx(prev, next) {
    for (const [name, delay] of battleSounds(prev, next)) play(name, delay);
  }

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

  function unitHtml(u, isActive) {
    const e = fx.units.get(u.uid) ?? {};
    const base = `${import.meta.env.BASE_URL}sprites/`;
    const stem = u.side === "party" ? `${u.id}_front` : `${u.id}_enemy`;
    const classes = ["token", u.side, e.cls, e.lunge && `lunge-${e.lunge}`, e.walk && "walk", isActive && !b.result && "bob"].filter(Boolean).join(" ");
    const pct = Math.max(0, (u.hp / u.maxHp) * 100);
    const float = e.text ? `<span class="float ${e.cls}">${e.text}</span>` : "";
    // Jobs with a painted attack pose swap to it; everyone else plays the frame strip (idle, attack, hit) from tools/make_frames.py.
    const painted = e.lunge && u.side === "party" && ATTACK_ART.has(u.id);
    const sprite = painted
      ? `<img class="${classes}" alt="${u.name}" src="${base}${u.id}_attack.png"${e.walk ? ` style="${e.walk}"` : ""} />`
      : `<span class="${classes}" role="img" aria-label="${u.name}"${e.walk ? ` style="${e.walk}"` : ""}><span class="sprite ${animOf(e)}" style="--sheet:url(${base}${stem}_anim.png);--d:${idleDelay(u.uid)}s"></span></span>`;
    return `${sprite}${float}<div class="hp"><div class="${u.side}" style="width:${pct}%"></div></div><div class="sts">${badges(u)}</div><span class="face">${ARROWS[facingOf(u).join()]}</span>`;
  }

  function ghostHtml(u) {
    const src = u.side === "party" ? `${import.meta.env.BASE_URL}sprites/${u.id}_front.png` : `${import.meta.env.BASE_URL}sprites/${u.id}_enemy.png`;
    const e = fx.units.get(u.uid);
    return `<img class="token dying" alt="" src="${src}" /><span class="float hit">${e.text}</span>`;
  }

  const ghostAt = (x, y) => {
    const g = fx.dead.find((u) => u.x === x && u.y === y);
    return g ? ghostHtml(g) : "";
  };

  function render() {
    if (!b) {
      root.hidden = true;
      root.innerHTML = "";
      return;
    }
    root.hidden = false;
    if (b !== shown) {
      fx = diffFx(shown, b);
      playFx(shown, b);
      shown = b;
      onChange(b);
    } else {
      fx = { units: new Map(), dead: [] };
    }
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
        const h = heightAt(b, x, y);
        if (h) cls.push(`h${h}`);
        const zone = zoneAt(b, x, y);
        if (zone) cls.push(`zone-${zone}`);
        let tip = [h && `height ${h}`, zone && `${zone} tile`].filter(Boolean).join(", ");
        if (unit && targets.has(unit.uid)) {
          const me = activeUnit(b);
          const sk = me.skills[mode];
          const flank = flankOf(me, unit);
          tip = `${sk.type === "attack" ? `~${skillValue(me, sk, unit, b)} dmg, ` : ""}${flank} attack${tip ? `, ${tip}` : ""}`;
        }
        if (unit && unit.uid === active.uid && !b.result) cls.push("active");
        const label = [`Column ${x + 1}, row ${y + 1}`, unit && `${unit.name}, ${unit.side === "party" ? "ally" : "enemy"}, ${unit.hp} of ${unit.maxHp} HP`, !unit && cls.includes("wall") && "wall", reach.has(`${x},${y}`) && "can move here", unit && targets.has(unit.uid) && "valid target", tip].filter(Boolean).join(", ");
        cells += `<div class="${cls.join(" ")}" role="gridcell" tabindex="${x === cursor.x && y === cursor.y ? 0 : -1}" aria-label="${label}" data-x="${x}" data-y="${y}"${tip ? ` title="${tip}"` : ""}>${unit ? unitHtml(unit, unit.uid === active.uid) : ghostAt(x, y)}</div>`;
      }
    }

    let controls;
    if (b.result) {
      const enc = encOf(b);
      const loot = Object.entries(enc.drops ?? {}).map(([k, n]) => `${n} ${k.replace(/_/g, " ")}`).join(", ") || "none";
      const msg = b.result === "win" ? `Victory! Party gains ${enc.xp} XP, ${jpReward(enc)} JP and ${goldReward(enc)} gold. Loot: ${loot}.`
        : b.result === "flee" ? "You fled the battle." : "Defeat. Your party limps back to town.";
      controls = `<p class="result ${b.result}">${msg}</p><button data-do="done">Continue</button>`;
    } else if (playerTurn()) {
      const skillButtons = active.skills
        .map((s, i) => `<button data-do="skill" data-skill="${i}" class="${mode === i ? "active" : ""}" ${b.turnState.acted ? "disabled" : ""}>${s.name} (${skillLabel(s)}, rng ${s.range})</button>`)
        .join("");
      controls = `<p><b>${active.name}</b> Lv ${active.level} - HP ${active.hp}/${active.maxHp} | ATK ${effAtk(active)} DEF ${effDef(active)} MOV ${active.move} ${badges(active)}</p>
        <button data-do="move" class="${mode === "move" ? "active" : ""}" ${b.turnState.moved ? "disabled" : ""}>Move</button>
        ${skillButtons}
        <button data-do="end">End turn</button> <button data-do="flee">Flee</button>`;
    } else {
      controls = `<p>${active.name} is acting...</p>`;
    }

    const hadFocus = root.contains(document.activeElement) && document.activeElement.classList.contains("cell");
    root.innerHTML = `<h2>${encOf(b).name} <small>Round ${b.round}</small></h2>
      <div class="grid biome-${encOf(b).biome ?? "grass"}" role="grid" aria-label="Battlefield" style="grid-template-columns: repeat(${W}, var(--cell, 64px))">${cells}</div>
      <div class="controls">${controls}</div>
      <small class="note">Keys: arrows + Enter on the grid, M move, 1-9 skills, E end turn, Esc cancel.</small>
      <div class="log" role="log" aria-live="polite">${b.log.slice(-6).map((l) => `<div>${l}</div>`).join("")}</div>`;
    if (hadFocus) root.querySelector(`.cell[data-x="${cursor.x}"][data-y="${cursor.y}"]`)?.focus();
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
    if (!cell) return;
    cursor = { x: Number(cell.dataset.x), y: Number(cell.dataset.y) };
    activateCell(cursor.x, cursor.y);
  });

  function activateCell(x, y) {
    if (!playerTurn()) return;
    if (mode === "move") {
      b = moveUnit(b, x, y);
      mode = null;
    } else if (typeof mode === "number") {
      const target = b.units.find((u) => u.hp > 0 && u.x === x && u.y === y);
      if (target) b = act(b, mode, target.uid);
      mode = null;
    }
    render();
  }

  const MOVES = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  root.addEventListener("keydown", (e) => {
    const cell = e.target.closest?.(".cell");
    if (!b || !cell) return;
    if (MOVES[e.key]) {
      e.preventDefault();
      cursor = { x: Math.max(0, Math.min(W - 1, cursor.x + MOVES[e.key][0])), y: Math.max(0, Math.min(H - 1, cursor.y + MOVES[e.key][1])) };
      root.querySelector(`.cell[data-x="${cursor.x}"][data-y="${cursor.y}"]`)?.focus();
      for (const c of root.querySelectorAll(".cell")) c.tabIndex = c.dataset.x == cursor.x && c.dataset.y == cursor.y ? 0 : -1;
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      activateCell(cursor.x, cursor.y);
    }
  });

  // Hotkeys for the player's turn; ignored while typing or with modifier keys.
  document.addEventListener("keydown", (e) => {
    if (!playerTurn() || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName)) return;
    const u = activeUnit(b);
    const key = e.key.toLowerCase();
    if (key === "m" && !b.turnState.moved) mode = mode === "move" ? null : "move";
    else if (/^[1-9]$/.test(key) && u.skills[Number(key) - 1] && !b.turnState.acted) mode = mode === Number(key) - 1 ? null : Number(key) - 1;
    else if (key === "e") {
      b = endTurn(b);
      mode = null;
      render();
      return stepEnemies();
    } else if (key === "escape") mode = null;
    else return;
    render();
  });

  return {
    isActive: () => !!b,
    // What the audio engine needs to pick music: whether a fight is on, if it is a boss, and if a result is showing.
    sound: () => ({ battle: !!b, boss: !!(b && encOf(b)?.boss), result: !!b?.result }),
    // Restores a saved battle; ignores one whose encounter no longer exists.
    resume(saved) {
      if (!saved || !(saved.enc ?? encounters[saved.encounterId])) return false;
      b = saved;
      mode = null;
      shown = saved;
      render();
      stepEnemies();
      return true;
    },
    // `made` can supply a prebuilt battle (rift floors); otherwise the encounter id is used.
    start(party, encounterId, made = null) {
      shown = null;
      b = made ?? createBattle(party, encounterId);
      mode = null;
      render();
      stepEnemies();
    },
  };
}
