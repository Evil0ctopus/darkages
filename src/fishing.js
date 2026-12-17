const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function selectFish(species, level, rodId, baited, random = Math.random) {
  const eligible = species.filter(([, fish]) => fish && level >= fish.levelReq);
  if (!eligible.length) return null;
  const weights = eligible.map(([, fish]) => 1 + (fish.levelReq - 1) *
    (0.1 * (level - 1) + (rodId === "ironbark_rod" ? 0.5 : 0) + (baited ? 0.5 : 0)));
  let choice = random() * weights.reduce((sum, weight) => sum + weight, 0);
  for (let i = 0; i < eligible.length; i++) {
    choice -= weights[i];
    if (choice < 0) return eligible[i];
  }
  return eligible.at(-1);
}

export function createFishingSession({
  fishId, biteDelayMs, hookWindowMs, castPower, rodControl, assist,
}) {
  if (!fishId || !Number.isFinite(biteDelayMs) || biteDelayMs < 0 ||
      !Number.isFinite(hookWindowMs) || hookWindowMs <= 0 ||
      !Number.isFinite(castPower) || castPower < 0 || castPower > 1 ||
      !Number.isFinite(rodControl) || rodControl < 0 || rodControl > 1) {
    throw new Error("Invalid fishing session configuration");
  }
  return {
    fishId, phase: "waiting", elapsed: 0, biteDelayMs, hookWindowMs, castPower,
    rodControl, assist: Boolean(assist), biteElapsed: 0, fightElapsed: 0,
    tension: 0.5, progress: 0,
  };
}

export function advanceFishing(session, deltaMs, input, fish) {
  if (!session || !["waiting", "bite", "fight"].includes(session.phase)) {
    throw new Error("Fishing session is not active");
  }
  if (!Number.isFinite(deltaMs) || deltaMs < 0) throw new Error("Invalid fishing time step");
  if (!fish || !Number.isFinite(fish.fightMs) || fish.fightMs <= 0 ||
      !Number.isFinite(fish.strugglePeriodMs) || fish.strugglePeriodMs <= 0) {
    throw new Error("Invalid fish definition");
  }
  if (deltaMs === 0) return { session, events: [] };

  if (session.phase === "waiting") {
    const elapsed = session.elapsed + deltaMs;
    if (elapsed < session.biteDelayMs) return { session: { ...session, elapsed }, events: [] };
    const biteElapsed = elapsed - session.biteDelayMs;
    if (session.assist) {
      return {
        session: { ...session, phase: "fight", elapsed, fightElapsed: 0, tension: 0.5 },
        events: ["bite", "hooked"],
      };
    }
    if (biteElapsed >= session.hookWindowMs) {
      return { session: { ...session, phase: "lost", elapsed, biteElapsed }, events: ["bite", "lost"] };
    }
    return { session: { ...session, phase: "bite", elapsed, biteElapsed }, events: ["bite"] };
  }

  if (session.phase === "bite") {
    if (input.hook) {
      return { session: { ...session, phase: "fight", fightElapsed: 0, tension: 0.5 }, events: ["hooked"] };
    }
    const biteElapsed = session.biteElapsed + deltaMs;
    return biteElapsed >= session.hookWindowMs
      ? { session: { ...session, phase: "lost", biteElapsed }, events: ["lost"] }
      : { session: { ...session, biteElapsed }, events: [] };
  }

  const fightElapsed = session.fightElapsed + deltaMs;
  const wave = (Math.sin(fightElapsed / fish.strugglePeriodMs * Math.PI * 2) + 1) / 2;
  const safeMin = fish.safeTension?.[0] ?? 0.2;
  const safeMax = fish.safeTension?.[1] ?? 0.85;
  let tension;
  let progress = session.progress;

  if (session.assist) {
    tension = 0.5 + (wave - 0.5) * 0.36;
    if (input.reel) progress += deltaMs / fish.fightMs * (1 + session.rodControl);
  } else {
    const pressure = (wave * 2 - 1) * fish.pull;
    const adjustment = input.reel ? fish.reelTension : -fish.relax;
    tension = clamp(
      session.tension + (pressure + adjustment) * (1 - session.rodControl) * deltaMs / 1000,
      0, 1,
    );
    if (input.reel && tension >= safeMin && tension <= safeMax) {
      progress += deltaMs / fish.fightMs * (1 + session.rodControl);
    }
  }

  const next = { ...session, fightElapsed, tension, progress: clamp(progress, 0, 1) };
  if (!session.assist && tension <= 0.08) {
    return { session: { ...next, phase: "lost" }, events: ["lost"] };
  }
  if (!session.assist && tension >= 0.92) {
    return { session: { ...next, phase: "lost" }, events: ["lost"] };
  }
  if (next.progress >= 1) return { session: { ...next, phase: "caught" }, events: ["caught"] };
  return { session: next, events: [] };
}
