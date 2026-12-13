// Picks sound effects for what just happened between two battle states (pure, so it is easy to test).
const FIRE = /fire|flame|ember|burn|breath|inferno/i;

function skillSound(skill) {
  if (skill.type === "heal") return "heal";
  if (skill.type === "buff") return "buff";
  if (FIRE.test(skill.name)) return "fire";
  if (skill.magic) return "magic";
  return skill.range > 1 ? "arrow" : "slash";
}

const hpOf = (b, uid) => b.units.find((u) => u.uid === uid)?.hp;

// Returns [soundName, delaySeconds] pairs in play order for the step from `prev` to `next`.
export function battleSounds(prev, next) {
  if (!prev || !next || prev.encounterId !== next.encounterId) return [];
  if (next.result && !prev.result) return [[next.result === "win" ? "win" : next.result === "lose" ? "lose" : "click", 0.25]];

  const out = [];
  const newLog = next.log.slice(prev.log.length);
  const used = newLog.find((l) => / uses .+: /.test(l));

  if (used) {
    const attacker = prev.units.find((u) => u.uid === prev.order[prev.turn]);
    const skill = attacker?.skills?.find((s) => used.includes(` uses ${s.name}: `));
    if (skill) out.push([skillSound(skill), 0]);
    if (next.units.some((u) => u.hp < (hpOf(prev, u.uid) ?? 0))) out.push([/\((back hit|side hit|critical)\)/.test(used) ? "crit" : "hit", 0.08]);
    if (/stun/.test(used)) out.push(["stun", 0.2]);
    else if (/poison/.test(used)) out.push(["poison", 0.2]);
  } else if (newLog.some((l) => / suffers \d+ poison/.test(l) || /hurt by the ground/.test(l))) {
    out.push(["poison", 0]);
  } else if (next.units.some((u) => {
    const old = prev.units.find((x) => x.uid === u.uid);
    return old && u.hp > 0 && (old.x !== u.x || old.y !== u.y);
  })) {
    out.push(["step", 0]);
  }

  if (next.units.some((u) => u.hp <= 0 && hpOf(prev, u.uid) > 0)) out.push(["death", 0.25]);
  return out;
}
