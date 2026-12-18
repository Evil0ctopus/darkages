import { play } from "./audio.js";
import { battleSounds } from "./battleSounds.js";
import encounters from "../data/encounters.json";
import { jpReward, goldReward, heightAt, zoneAt, facingOf, flankOf, skillValue, createBattle, activeUnit, reachable, battlePath, moveUnit, act, endTurn, targetsFor, effAtk, effDef, W, H } from "./battle.js";
import { aiTurn } from "./battleAi.js";
import { skillVisual, effectSvg } from "./battleAnimation.js";

const encOf = (b) => b.enc ?? encounters[b.encounterId];

const ENEMY_DELAY_MS = 450;

const STATUS_ICON = { atk_up: "ATK+", atk_down: "ATK-", def_up: "DEF+", def_down: "DEF-", poison: "PSN", regen: "RGN", stun: "STN" };
const skillLabel = (s) => [{ heal: "heal", buff: "buff", debuff: "debuff" }[s.type] ?? "atk", s.aoe && "area", s.status && s.type === "attack" && s.status.kind.replace("_", " ")].filter(Boolean).join(", ");
const ARROWS = { "1,0": "\u2192", "-1,0": "\u2190", "0,1": "\u2193", "0,-1": "\u2191" };
const animOf = (e) => (e.cls === "hit" ? "anim-hit" : "anim-idle");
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
  let busy = false;
  let display = null;
  let playbackId = 0;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const artFailures = new Set();
  // CSS custom-property URLs resolve against the built stylesheet, not the page.
  const base = new URL(`${import.meta.env.BASE_URL}sprites/`, document.baseURI).href;
  const stemOf = (u) => `${u.id}_${u.side === "party" ? "front" : "enemy"}`;

  function checkArtwork() {
    for (const stem of new Set(b.units.map(stemOf))) {
      for (const suffix of ["_anim", ""]) {
        const file = `${stem}${suffix}.png`;
        const image = new Image();
        const failed = () => {
          artFailures.add(file);
          if (!busy) render();
        };
        image.onerror = failed;
        image.onload = () => {
          if (suffix && (image.naturalWidth !== 1024 || image.naturalHeight !== 128)) {
            failed();
            return;
          }
          if (artFailures.delete(file) && !busy) render();
        };
        image.src = `${base}${file}`;
      }
    }
  }

  // HP deltas also cover counters, reflection, drain and end-of-turn damage.
  function diffFx(prev, next) {
    const out = { units: new Map(), dead: [] };
    if (!prev || prev.encounterId !== next.encounterId) return out;
    for (const u of next.units) {
      const old = prev.units.find((x) => x.uid === u.uid);
      if (!old || old.hp === u.hp) continue;
      const delta = u.hp - old.hp;
      out.units.set(u.uid, { cls: delta < 0 ? "hit" : "healed", text: delta < 0 ? `${delta}` : `+${delta}` });
      if (old.hp > 0 && u.hp <= 0) out.dead.push(old);
    }
    return out;
  }

  function playFx(prev, next) {
    for (const [name, delay] of battleSounds(prev, next)) play(name, delay);
  }

  const playerTurn = () => b && !busy && !b.result && activeUnit(b).side === "party";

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

  function unitHtml(u, isActive, state) {
    const e = fx.units.get(u.uid) ?? {};
    const stem = stemOf(u);
    const classes = ["token", u.side, e.cls, isActive && !state.result && "bob"].filter(Boolean).join(" ");
    const pct = Math.max(0, (u.hp / u.maxHp) * 100);
    const float = e.text ? `<span class="float ${e.cls}">${e.text}</span>` : "";
    const fallback = artFailures.has(`${stem}_anim.png`);
    const sprite = fallback
      ? artFailures.has(`${stem}.png`)
        ? `<span class="${classes} missing-art" data-uid="${u.uid}" role="img" aria-label="${u.name}: artwork unavailable">?</span>`
        : `<img class="${classes}" data-uid="${u.uid}" alt="${u.name}" src="${base}${stem}.png" />`
      : `<span class="${classes}" data-uid="${u.uid}" role="img" aria-label="${u.name}"><span class="sprite ${animOf(e)}" style="--sheet:url(${base}${stem}_anim.png);--d:${idleDelay(u.uid)}s"></span></span>`;
    return `${sprite}${float}<div class="hp"><div class="${u.side}" style="width:${pct}%"></div></div><div class="sts">${badges(u)}</div><span class="face">${ARROWS[facingOf(u).join()]}</span>`;
  }

  function ghostHtml(u) {
    const src = `${base}${stemOf(u)}.png`;
    const e = fx.units.get(u.uid);
    return `<img class="token dying" alt="" src="${src}" /><span class="float hit">${e.text}</span>`;
  }

  const ghostAt = (x, y) => {
    const g = fx.dead.find((u) => u.x === x && u.y === y);
    return g ? ghostHtml(g) : "";
  };

  function render(state = display ?? b) {
    if (!state) {
      root.hidden = true;
      root.innerHTML = "";
      return;
    }
    root.hidden = false;
    if (state !== shown) {
      fx = diffFx(shown, state);
      playFx(shown, state);
      shown = state;
      if (!busy) onChange(state);
    } else {
      fx = { units: new Map(), dead: [] };
    }
    const { reach, targets } = highlights();
    const active = activeUnit(state);
    let cells = "";
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const unit = state.units.find((u) => u.hp > 0 && u.x === x && u.y === y);
        const cls = ["cell"];
        if (state.walls.some(([wx, wy]) => wx === x && wy === y)) cls.push("wall");
        if (reach.has(`${x},${y}`)) cls.push("reach");
        if (unit && targets.has(unit.uid)) cls.push("target");
        const h = heightAt(state, x, y);
        if (h) cls.push(`h${h}`);
        const zone = zoneAt(state, x, y);
        if (zone) cls.push(`zone-${zone}`);
        let tip = [h && `height ${h}`, zone && `${zone} tile`].filter(Boolean).join(", ");
        if (unit && targets.has(unit.uid)) {
          const me = activeUnit(b);
          const sk = me.skills[mode];
          const flank = flankOf(me, unit);
          tip = `${sk.type === "attack" ? `~${skillValue(me, sk, unit, b)} dmg, ` : ""}${flank} attack${tip ? `, ${tip}` : ""}`;
        }
        if (unit && unit.uid === active.uid && !state.result) cls.push("active");
        const label = [`Column ${x + 1}, row ${y + 1}`, unit && `${unit.name}, ${unit.side === "party" ? "ally" : "enemy"}, ${unit.hp} of ${unit.maxHp} HP`, !unit && cls.includes("wall") && "wall", reach.has(`${x},${y}`) && "can move here", unit && targets.has(unit.uid) && "valid target", tip].filter(Boolean).join(", ");
        cells += `<div class="${cls.join(" ")}" role="gridcell" tabindex="${x === cursor.x && y === cursor.y ? 0 : -1}" aria-label="${label}" data-x="${x}" data-y="${y}"${tip ? ` title="${tip}"` : ""}>${unit ? unitHtml(unit, unit.uid === active.uid, state) : ghostAt(x, y)}</div>`;
      }
    }

    let controls;
    if (busy) {
      controls = '<p role="status">Action in progress...</p>';
    } else if (state.result) {
      const enc = encOf(state);
      const loot = Object.entries(enc.drops ?? {}).map(([k, n]) => `${n} ${k.replace(/_/g, " ")}`).join(", ") || "none";
      const msg = state.result === "win" ? `Victory! Party gains ${enc.xp} XP, ${jpReward(enc)} JP and ${goldReward(enc)} gold. Loot: ${loot}.`
        : state.result === "flee" ? "You fled the battle."
        : state.worldEncounter ? "Defeat. Your party returns to camp." : "Defeat. Your party limps back to town.";
      controls = `<p class="result ${state.result}">${msg}</p><button data-do="done">Continue</button>`;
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
    const html = `<h2>${encOf(state).name} <small>Round ${state.round}</small></h2>
      <div class="battle-stage"><div class="grid biome-${encOf(state).biome ?? "grass"}" role="grid" aria-label="Battlefield" style="grid-template-columns: repeat(${W}, var(--cell, 64px))">${cells}</div><div class="battle-effects" aria-hidden="true"></div></div>
      <div class="controls">${controls}</div>
      <small class="note">Keys: arrows + Enter on the grid, M move, 1-9 skills, E end turn, Esc cancel.</small>
      <div class="art-warning" role="alert"></div>
      <div class="log" role="log" aria-live="polite">${state.log.slice(-6).map((l) => `<div>${l}</div>`).join("")}</div>`;
    // Keep unchanged cells in place so selection and highlights don't restart idle loops.
    const oldGrid = root.querySelector(".grid");
    if (!oldGrid) {
      root.innerHTML = html;
    } else {
      const template = document.createElement("template");
      template.innerHTML = html;
      const nextGrid = template.content.querySelector(".grid");
      oldGrid.className = nextGrid.className;
      [...nextGrid.children].forEach((next, i) => {
        const old = oldGrid.children[i];
        for (const attr of [...old.attributes]) if (!next.hasAttribute(attr.name)) old.removeAttribute(attr.name);
        for (const attr of next.attributes) old.setAttribute(attr.name, attr.value);
        if (old.innerHTML !== next.innerHTML) old.innerHTML = next.innerHTML;
      });
      for (const selector of ["h2", ".controls", ".log"]) {
        root.querySelector(selector).innerHTML = template.content.querySelector(selector).innerHTML;
      }
    }
    const missing = [...new Set(state.units.flatMap((u) => {
      const stem = stemOf(u);
      return [`${stem}_anim.png`, `${stem}.png`].filter((file) => artFailures.has(file));
    }))];
    root.querySelector(".art-warning").textContent = missing.length
      ? `Battle artwork is missing or incompatible: ${missing.join(", ")}. Reload when connected; static artwork is used where available.` : "";
    root.setAttribute("aria-busy", String(busy));
    if (hadFocus) root.querySelector(`.cell[data-x="${cursor.x}"][data-y="${cursor.y}"]`)?.focus();
  }

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const tokenOf = (uid) => [...root.querySelectorAll(".token[data-uid]")].find((el) => el.dataset.uid === uid);
  const cellOf = (x, y) => root.querySelector(`.cell[data-x="${x}"][data-y="${y}"]`);
  const centerOf = (unit) => {
    const cell = cellOf(unit.x, unit.y).getBoundingClientRect();
    const layer = root.querySelector(".battle-effects").getBoundingClientRect();
    return { x: cell.left - layer.left + cell.width / 2, y: cell.top - layer.top + cell.height / 2 };
  };

  function effect(family, point, impact = false) {
    const el = document.createElement("span");
    el.className = `battle-effect effect-${family}${impact ? " impact" : ""}`;
    el.innerHTML = effectSvg(family);
    el.style.left = `${point.x}px`;
    el.style.top = `${point.y}px`;
    root.querySelector(".battle-effects").append(el);
    return el;
  }

  async function presentStep(before, { state, event }, id) {
    const stillCurrent = () => playbackId === id;
    const actor = before.units.find((u) => u.uid === event.uid);
    const duration = reducedMotion.matches ? 100 : 240;
    if (event.type === "move") {
      root.dataset.phase = "move";
      const next = state.units.find((u) => u.uid === event.uid);
      const path = battlePath(before, event.uid, next.x, next.y);
      if (!reducedMotion.matches && path.length) {
        const from = centerOf(actor);
        const frames = path.map(([x, y]) => {
          const to = centerOf({ x, y });
          return { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px)` };
        });
        const token = tokenOf(actor.uid);
        token.style.position = "relative";
        token.parentElement.style.zIndex = "4";
        const movement = token.animate(frames, { duration: Math.max(240, (path.length - 1) * 130), easing: "linear", fill: "forwards" });
        await movement.finished;
        if (!stillCurrent()) return;
      }
      display = state;
      render();
      // The moved token is now in its destination cell, not translated from its old cell.
    } else if (event.type === "skill") {
      const family = skillVisual(event.skill);
      const target = before.units.find((u) => u.uid === event.targetUid);
      root.dataset.effect = family;
      root.dataset.skill = event.skill.name;
      root.dataset.phase = "windup";
      const token = tokenOf(actor.uid);
      const strip = token?.querySelector(".sprite");
      strip?.classList.replace("anim-idle", "anim-attack");
      let windup;
      if (!reducedMotion.matches) {
        const from = centerOf(actor), to = centerOf(target);
        const angle = Math.atan2(to.y - from.y, to.x - from.x);
        windup = token?.animate([
          { transform: "translate(0, 0)" },
          { transform: `translate(${Math.cos(angle) * 7}px, ${Math.sin(angle) * 7}px)` },
          { transform: "translate(0, 0)" },
        ], { duration, easing: "ease-in-out" });
      }
      if (windup) await windup.finished;
      else await wait(duration);
      if (!stillCurrent()) return;
      const travelling = ["arrow", "fire", "ice", "magic", "bolt"].includes(family) && actor.uid !== target.uid;
      if (travelling && !reducedMotion.matches) {
        root.dataset.phase = "travel";
        const from = centerOf(actor), to = centerOf(target);
        const projectile = effect(family, from);
        const angle = family === "arrow" ? Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI : 0;
        const travelMs = Math.min(520, Math.max(200, Math.hypot(to.x - from.x, to.y - from.y) * 1.3));
        const flight = projectile.animate([
          { transform: `translate(-50%, -50%) rotate(${angle}deg)` },
          { transform: `translate(calc(-50% + ${to.x - from.x}px), calc(-50% + ${to.y - from.y}px)) rotate(${angle}deg)` },
        ], { duration: travelMs, easing: "linear", fill: "forwards" });
        await flight.finished;
        projectile.remove();
        if (!stillCurrent()) return;
      }
      root.dataset.phase = "impact";
      display = state;
      render();
      const affected = state.units.filter((u) => {
        const old = before.units.find((v) => v.uid === u.uid);
        return old && (old.hp !== u.hp || JSON.stringify(old.statuses) !== JSON.stringify(u.statuses));
      });
      // Include the intended target even if a capped heal/buff causes no HP change.
      if (!affected.some((u) => u.uid === target.uid)) affected.push(target);
      const impacts = affected.map((u) => {
        const old = before.units.find((v) => v.uid === u.uid);
        const reaction = old && u.hp > old.hp ? "heal"
          : u.uid === actor.uid && old && u.hp < old.hp ? "strike" : family;
        return effect(reaction, centerOf(u), true);
      });
      if (!reducedMotion.matches) {
        await Promise.all(impacts.map((el) => el.animate([
          { opacity: 0.3, transform: "translate(-50%, -50%) scale(0.7)" },
          { opacity: 1, transform: "translate(-50%, -50%) scale(1)" },
          { opacity: 0, transform: "translate(-50%, -50%) scale(1.15)" },
        ], { duration: 650, easing: "ease-out", fill: "forwards" }).finished));
      } else await wait(180);
      impacts.forEach((el) => el.remove());
    } else {
      display = state;
      render();
      // End-of-turn poison, regeneration and ground damage also need time to read.
      if (before.units.some((u) => state.units.find((v) => v.uid === u.uid)?.hp !== u.hp)) {
        root.dataset.phase = "impact";
        await wait(reducedMotion.matches ? 180 : 650);
      }
    }
  }

  async function present(steps) {
    if (!steps.length) return;
    const id = ++playbackId;
    busy = true;
    display = b;
    let before = b;
    b = steps.at(-1).state;
    // Persist the resolved action once, before playing it; reloading cannot repeat damage.
    onChange(b);
    mode = null;
    render();
    for (const step of steps) {
      await presentStep(before, step, id);
      if (id !== playbackId) return;
      before = step.state;
    }
    busy = false;
    display = null;
    root.dataset.phase = "idle";
    delete root.dataset.effect;
    delete root.dataset.skill;
    render();
    stepEnemies();
  }

  function stepEnemies() {
    clearTimeout(timer);
    if (busy) return;
    if (!b || b.result || activeUnit(b).side !== "enemy") {
      mode = null;
      render();
      return;
    }
    timer = setTimeout(() => {
      const steps = [];
      aiTurn(b, (state, event) => steps.push({ state, event }));
      void present(steps);
    }, ENEMY_DELAY_MS);
  }

  root.addEventListener("click", (e) => {
    if (!b || busy) return;
    const btn = e.target.closest("button");
    if (btn) {
      const what = btn.dataset.do;
      if (what === "done") {
        const finished = b;
        b = null;
        render();
        if (onFinish(finished) === false) {
          b = finished;
          render();
        }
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
        void present([{ state: endTurn(b), event: { type: "turn" } }]);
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
      const state = moveUnit(b, x, y);
      if (state !== b) {
        void present([{ state, event: { type: "move", uid: activeUnit(b).uid } }]);
        return;
      }
    } else if (typeof mode === "number") {
      const target = b.units.find((u) => u.hp > 0 && u.x === x && u.y === y);
      if (target) {
        const actor = activeUnit(b);
        const state = act(b, mode, target.uid);
        if (state !== b) {
          void present([{ state, event: { type: "skill", uid: actor.uid, skill: actor.skills[mode], targetUid: target.uid } }]);
          return;
        }
      }
    }
    mode = null;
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
      void present([{ state: endTurn(b), event: { type: "turn" } }]);
      return;
    } else if (key === "escape") mode = null;
    else return;
    render();
  });

  return {
    isActive: () => !!b,
    // What the audio engine needs to pick music: whether a fight is on, if it is a boss, and if a result is showing.
    sound: () => ({ battle: !!b, boss: !!(b && encOf(b)?.boss), result: !busy && !!b?.result }),
    // Restores a saved battle; ignores one whose encounter no longer exists.
    resume(saved) {
      if (!saved || !(saved.enc ?? encounters[saved.encounterId])) return false;
      b = saved;
      clearTimeout(timer);
      playbackId++;
      busy = false;
      display = null;
      mode = null;
      shown = saved;
      render();
      checkArtwork();
      stepEnemies();
      return true;
    },
    // `made` can supply a prebuilt battle (rift floors); otherwise the encounter id is used.
    start(party, encounterId, made = null) {
      clearTimeout(timer);
      playbackId++;
      busy = false;
      display = null;
      shown = null;
      b = made ?? createBattle(party, encounterId);
      mode = null;
      render();
      checkArtwork();
      stepEnemies();
    },
  };
}
