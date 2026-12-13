import { play } from "./audio.js";
import encounters from "../data/encounters.json";
import { jpReward, goldReward, heightAt, zoneAt, facingOf, flankOf, skillValue, createBattle, activeUnit, reachable, moveUnit, act, endTurn, targetsFor, aiTurn, effAtk, effDef, W, H } from "./battle.js";

const ENEMY_DELAY_MS = 450;

const STATUS_ICON = { atk_up: "ATK+", atk_down: "ATK-", def_up: "DEF+", def_down: "DEF-", poison: "PSN", regen: "RGN", stun: "STN" };
const skillLabel = (s) => [{ heal: "heal", buff: "buff", debuff: "debuff" }[s.type] ?? "atk", s.aoe && "area", s.status && s.type === "attack" && s.status.kind.replace("_", " ")].filter(Boolean).join(", ");
const ARROWS = { "1,0": "\u2192", "-1,0": "\u2190", "0,1": "\u2193", "0,-1": "\u2191" };
// Every job has an `{id}_attack.png` pose (tools/slice_attacks.py) shown while the unit attacks.
const ATTACK_ART = new Set(["knight", "archer", "monk", "thief", "black_mage", "white_healer", "lancer", "alchemist", "paladin", "ninja", "berserker", "sage", "duelist", "chronomancer", "conjurer", "minstrel", "earthshaper", "seer", "warden", "hexer", "ranger", "druid", "gladiator", "artificer"]);
const badges = (u) => (u.statuses ?? []).map((st) => `<i class="st ${st.kind}">${STATUS_ICON[st.kind]}${st.turns}</i>`).join("");

// Renders and drives one battle inside `root`. Calls onFinish(battle) once the player dismisses the result.
export function createBattleUi(root, onFinish, onChange = () => {}) {
  let b = null;
  let mode = null; // null | "move" | skill index
  let timer = null;
  let shown = null; // last battle state rendered, used to diff for animations
  let fx = { units: new Map(), dead: [] };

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
    if (!prev || prev.encounterId !== next.encounterId) return;
    if (next.result && !prev.result) return play(next.result === "win" ? "win" : next.result === "lose" ? "lose" : "click");
    if (fx.dead.length) return play("death");
    const texts = [...fx.units.values()].map((e) => e.cls);
    if (texts.includes("hit")) play("hit");
    else if (texts.includes("healed")) play("heal");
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
    const pose = e.lunge && ATTACK_ART.has(u.id) ? "attack" : "front";
    const src = u.side === "party" ? `${import.meta.env.BASE_URL}sprites/${u.id}_${pose}.png` : `${import.meta.env.BASE_URL}sprites/${u.id}_enemy.png`;
    const classes = ["token", u.side, e.cls, e.lunge && `lunge-${e.lunge}`, e.walk && "walk", isActive && !b.result && "bob"].filter(Boolean).join(" ");
    const pct = Math.max(0, (u.hp / u.maxHp) * 100);
    const float = e.text ? `<span class="float ${e.cls}">${e.text}</span>` : "";
    return `<img class="${classes}" alt="${u.name}" src="${src}"${e.walk ? ` style="${e.walk}"` : ""} />${float}<div class="hp"><div class="${u.side}" style="width:${pct}%"></div></div><div class="sts">${badges(u)}</div><span class="face">${ARROWS[facingOf(u).join()]}</span>`;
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
        cells += `<div class="${cls.join(" ")}" data-x="${x}" data-y="${y}"${tip ? ` title="${tip}"` : ""}>${unit ? unitHtml(unit, unit.uid === active.uid) : ghostAt(x, y)}</div>`;
      }
    }

    let controls;
    if (b.result) {
      const enc = encounters[b.encounterId];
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

    root.innerHTML = `<h2>${encounters[b.encounterId].name} <small>Round ${b.round}</small></h2>
      <div class="grid biome-${encounters[b.encounterId].biome ?? "grass"}" style="grid-template-columns: repeat(${W}, 64px)">${cells}</div>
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
    // Restores a saved battle; ignores one whose encounter no longer exists.
    resume(saved) {
      if (!saved || !encounters[saved.encounterId]) return false;
      b = saved;
      mode = null;
      shown = saved;
      render();
      stepEnemies();
      return true;
    },
    start(party, encounterId) {
      shown = null;
      b = createBattle(party, encounterId);
      mode = null;
      render();
      stepEnemies();
    },
  };
}
