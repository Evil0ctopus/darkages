export function createRealTimeCombat(position, now = 0, mapBounds = null) {
  const x = position.x, y = position.y;
  const bounds = {
    left: Math.max(x - 300, mapBounds?.left ?? -Infinity),
    right: Math.min(x + 300, mapBounds?.right ?? Infinity),
    top: Math.max(y - 180, mapBounds?.top ?? -Infinity),
    bottom: Math.min(y + 180, mapBounds?.bottom ?? Infinity),
  };
  const spawn = (id, name, spawnX, spawnY, hp, atk) =>
    unit(id, name, clamp(spawnX, bounds.left, bounds.right), clamp(spawnY, bounds.top, bounds.bottom), hp, atk);
  return {
    phase: "active",
    paused: false,
    elapsed: now,
    bounds,
    player: spawn("knight", "Knight", x - 80, y, 40, 9),
    companion: spawn("healer", "White Healer", x - 135, y + 45, 34, 7),
    enemies: [
      spawn("slime", "Slime", x + 170, y - 55, 26, 8),
      spawn("wolf", "Wolf", x + 220, y + 55, 24, 11),
    ],
  };
}

function unit(id, name, x, y, hp, atk) {
  return {
    id, name, x, y, hp, maxHp: hp, atk, def: id === "wolf" ? 2 : id === "slime" ? 2 : id === "knight" ? 6 : 3,
    facing: 1, action: "idle", actionElapsed: 0, cooldown: 0, healCooldown: 0,
  };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function nearestEnemy(source, enemies) {
  return enemies.filter((enemy) => enemy.hp > 0).sort((a, b) => distance(source, a) - distance(source, b))[0] ?? null;
}

function setFacing(source, target) {
  if (!target) return;
  source.facing = target.x >= source.x ? 1 : -1;
}

export function damageRealTimeCombat(state, attacker, target, amount) {
  if (target === state.player && target.action === "dodge") return 0;
  const defense = Math.max(0, target.def);
  const damage = Math.max(1, Math.round(amount * 8 / (8 + defense)));
  target.hp = Math.max(0, target.hp - damage);
  if (target.hp === 0) target.action = "defeat";
  return damage;
}

export function advanceRealTimeCombat(state, input = {}, deltaMs = 0) {
  if (state.paused) return state;
  const delta = Math.max(0, Math.min(deltaMs, 100));
  state.elapsed += delta;
  if (state.phase !== "active") return state;

  const player = state.player;
  player.cooldown = Math.max(0, player.cooldown - delta);
  let movementDelta = delta;
  player.actionElapsed += delta;
  if (player.action !== "idle") {
    const duration = player.action === "dodge" ? 360 : player.action === "ability" ? 600 : 560;
    movementDelta = Math.max(0, player.actionElapsed - duration);
    if (player.actionElapsed >= duration) {
      player.action = "idle";
      player.actionElapsed = 0;
      player.attackApplied = false;
    }
  }

  if (player.action === "idle") {
    const length = Math.hypot(input.x || 0, input.y || 0);
    if (length > 0) {
      const speed = 150;
      player.x = clamp(player.x + (input.x / length) * speed * movementDelta / 1000, state.bounds.left, state.bounds.right);
      player.y = clamp(player.y + (input.y / length) * speed * movementDelta / 1000, state.bounds.top, state.bounds.bottom);
      if (Math.abs(input.x) > 0) player.facing = input.x >= 0 ? 1 : -1;
    }
    if (input.dodge && player.cooldown === 0) {
      player.action = "dodge";
      player.actionElapsed = 0;
      player.cooldown = 800;
    } else if (input.ability && player.cooldown === 0) {
      player.action = "ability";
      player.actionElapsed = 0;
      player.cooldown = 2500;
      setFacing(player, nearestEnemy(player, state.enemies));
    } else if (input.attack && player.cooldown === 0) {
      player.action = "attack";
      player.actionElapsed = 0;
      player.cooldown = 650;
      setFacing(player, nearestEnemy(player, state.enemies));
    }
  }

  const attackImpact = player.action === "attack" && player.actionElapsed >= 300 && !player.attackApplied ||
    player.action === "ability" && player.actionElapsed >= 350 && !player.attackApplied;
  if (attackImpact) {
    const ability = player.action === "ability";
    const range = ability ? 82 : 66;
    const target = nearestEnemy(player, state.enemies);
    if (target && distance(player, target) <= range) {
      damageRealTimeCombat(state, player, target, ability ? 16 : 11);
      if (ability) target.stunnedUntil = state.elapsed + 900;
    }
    player.attackApplied = true;
  }
  if (player.action === "idle") player.attackApplied = false;

  const healer = state.companion;
  healer.cooldown = Math.max(0, healer.cooldown - delta);
  healer.healCooldown = Math.max(0, healer.healCooldown - delta);
  healer.actionElapsed += delta;
  if (healer.action !== "idle" && healer.actionElapsed >= 520) {
    healer.action = "idle";
    healer.actionElapsed = 0;
  }
  const targetX = player.x - player.facing * 55;
  const targetY = player.y + 38;
  const healerDistance = distance(healer, { x: targetX, y: targetY });
  if (healerDistance > 16) {
    const dx = (targetX - healer.x) / healerDistance;
    const dy = (targetY - healer.y) / healerDistance;
    healer.x = clamp(healer.x + dx * 110 * delta / 1000, state.bounds.left, state.bounds.right);
    healer.y = clamp(healer.y + dy * 110 * delta / 1000, state.bounds.top, state.bounds.bottom);
  }
  if (player.hp < player.maxHp * 0.55 && healer.healCooldown === 0) {
    healer.action = "heal";
    healer.actionElapsed = 0;
    healer.healCooldown = 5000;
    player.hp = Math.min(player.maxHp, player.hp + 10);
  } else if (healer.action === "idle" && healer.cooldown === 0) {
    const enemy = nearestEnemy(healer, state.enemies);
    if (enemy && distance(healer, enemy) <= 90) {
      healer.action = "attack";
      healer.actionElapsed = 0;
      healer.cooldown = 1100;
      setFacing(healer, enemy);
      if (enemy && distance(healer, enemy) <= 80) damageRealTimeCombat(state, healer, enemy, 7);
    }
  }

  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    enemy.cooldown = Math.max(0, enemy.cooldown - delta);
    enemy.actionElapsed += delta;
    if (enemy.action !== "idle" && enemy.actionElapsed >= 500) {
      enemy.action = "idle";
      enemy.actionElapsed = 0;
    }
    if ((enemy.stunnedUntil ?? 0) > state.elapsed) continue;
    const target = player.hp > 0 ? player : healer;
    const enemyDistance = distance(enemy, target);
    setFacing(enemy, target);
    if (enemyDistance <= 48) {
      if (enemy.cooldown === 0) {
        enemy.action = "attack";
        enemy.actionElapsed = 0;
        enemy.cooldown = enemy.id === "wolf" ? 850 : 1100;
        damageRealTimeCombat(state, enemy, target, enemy.atk);
      }
    } else {
      const dx = (target.x - enemy.x) / enemyDistance;
      const dy = (target.y - enemy.y) / enemyDistance;
      const speed = enemy.id === "wolf" ? 82 : 55;
      enemy.x = clamp(enemy.x + dx * speed * delta / 1000, state.bounds.left, state.bounds.right);
      enemy.y = clamp(enemy.y + dy * speed * delta / 1000, state.bounds.top, state.bounds.bottom);
    }
  }

  if (state.enemies.every((enemy) => enemy.hp <= 0)) state.phase = "victory";
  if (player.hp <= 0) state.phase = "defeat";
  return state;
}

export function toggleCombatPause(state) {
  state.paused = !state.paused;
  return state;
}
