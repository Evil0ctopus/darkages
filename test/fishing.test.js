import { describe, expect, it } from "vitest";
import { advanceFishing, createFishingSession, selectFish } from "../src/fishing.js";

const minnow = {
  fightMs: 1200, strugglePeriodMs: 1000, pull: 0.2,
  reelTension: 0.14, relax: 0.11, safeTension: [0.2, 0.85],
};

describe("playable fishing simulation", () => {
  it("limits catches by skill and changes rare-fish odds with skill, rod and bait", () => {
    const species = [["minnow", { levelReq: 1 }], ["trout", { levelReq: 3 }]];
    expect(selectFish(species, 1, "oak_rod", true, () => 0.99)[0]).toBe("minnow");
    expect(selectFish(species, 3, "oak_rod", false, () => 0.4)[0]).toBe("minnow");
    expect(selectFish(species, 3, "ironbark_rod", true, () => 0.4)[0]).toBe("trout");
    expect(selectFish(species, 10, "oak_rod", false, () => 0.4)[0]).toBe("trout");
    expect(selectFish(species, 0, "oak_rod", false)).toBeNull();
  });

  it("waits for a bite, enforces the hook window and starts a fight on hook", () => {
    let session = createFishingSession({
      fishId: "minnow", biteDelayMs: 500, hookWindowMs: 700,
      castPower: 0.5, rodControl: 0.2, assist: false,
    });
    const waiting = advanceFishing(session, 400, {}, minnow);
    expect(waiting.events).toEqual([]);
    session = waiting.session;
    const bite = advanceFishing(session, 100, {}, minnow);
    expect(bite).toMatchObject({ events: ["bite"], session: { phase: "bite" } });
    const hooked = advanceFishing(bite.session, 100, { hook: true }, minnow);
    expect(hooked).toMatchObject({ events: ["hooked"], session: { phase: "fight", tension: 0.5 } });
    expect(advanceFishing(bite.session, 700, {}, minnow).session.phase).toBe("lost");
  });

  it("reels to a catch and loses the fish when unmanaged tension reaches the limit", () => {
    const session = {
      ...createFishingSession({
        fishId: "minnow", biteDelayMs: 0, hookWindowMs: 700,
        castPower: 0.5, rodControl: 0.2, assist: false,
      }),
      phase: "fight",
    };
    const caught = advanceFishing(session, 1200, { reel: true }, minnow);
    expect(caught).toMatchObject({ events: ["caught"], session: { phase: "caught", progress: 1 } });

    const volatileFish = { ...minnow, pull: 0.7, reelTension: 0.3, strugglePeriodMs: 10000 };
    const taut = { ...session, rodControl: 0, tension: 0.85 };
    const lost = advanceFishing(taut, 500, { reel: true }, volatileFish);
    expect(lost).toMatchObject({ events: ["lost"], session: { phase: "lost" } });
  });

  it("assist automatically hooks and keeps tension safe while reeling remains interactive", () => {
    let session = createFishingSession({
      fishId: "minnow", biteDelayMs: 100, hookWindowMs: 700,
      castPower: 0.5, rodControl: 0.2, assist: true,
    });
    const bite = advanceFishing(session, 100, {}, minnow);
    expect(bite).toMatchObject({ events: ["bite", "hooked"], session: { phase: "fight" } });
    session = bite.session;
    const reeling = advanceFishing(session, 500, { reel: true }, minnow);
    expect(reeling.session.tension).toBeGreaterThanOrEqual(0.32);
    expect(reeling.session.tension).toBeLessThanOrEqual(0.68);
    expect(reeling.session.progress).toBeGreaterThan(0);
    expect(reeling.session.phase).toBe("fight");
  });

  it("rejects malformed fishing sessions and time steps", () => {
    expect(() => createFishingSession({
      fishId: "minnow", biteDelayMs: -1, hookWindowMs: 700,
      castPower: 0.5, rodControl: 0.2, assist: false,
    })).toThrow("Invalid fishing session");
    const session = createFishingSession({
      fishId: "minnow", biteDelayMs: 100, hookWindowMs: 700,
      castPower: 0.5, rodControl: 0.2, assist: false,
    });
    expect(() => advanceFishing(session, -1, {}, minnow)).toThrow("Invalid fishing time step");
  });
});
