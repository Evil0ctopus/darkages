import { describe, it, expect } from "vitest";
import { startTrip, advance, travelProgress } from "../src/time.js";

const base = { location: "a", travel: null, speed: 1, lastTick: 0 };

describe("time system", () => {
  it("completes a trip once duration elapses", () => {
    let s = startTrip(base, "b", 60000, 0);
    s = advance(s, 3000);
    expect(travelProgress(s).fraction).toBeCloseTo(0.05);
    s = advance(s, 60000, { offlineGapMs: Infinity });
    expect(s.location).toBe("b");
    expect(s.travel).toBeNull();
  });

  it("speed multiplier shortens travel", () => {
    let s = startTrip({ ...base, speed: 10 }, "b", 60000, 0);
    s = advance(s, 4000);
    expect(travelProgress(s).remainingMs).toBe(20000);
  });

  it("long offline gaps run at 1x", () => {
    let s = startTrip({ ...base, speed: 10 }, "b", 600000, 0);
    s = advance(s, 60000);
    expect(travelProgress(s).remainingMs).toBe(540000);
  });
});
