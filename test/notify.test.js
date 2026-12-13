import { describe, it, expect } from "vitest";
import { arrivedAt, notifyArrival, arrivalDelay, armArrival } from "../src/notify.js";

describe("arrival detection", () => {
  it("reports the destination only when a trip just finished", () => {
    expect(arrivedAt({ travel: { to: "keep" }, location: "a" }, { travel: null, location: "keep" })).toBe("keep");
    expect(arrivedAt({ travel: null, location: "a" }, { travel: null, location: "a" })).toBeNull();
    expect(arrivedAt({ travel: { to: "b" } }, { travel: { to: "b" } })).toBeNull();
  });

  it("never notifies without permission support", () => {
    expect(notifyArrival("Keep", true)).toBe(false);
  });
});

describe("closed-tab arrival alerts", () => {
  it("counts the real time left on a trip and skips arming when alerts are off", async () => {
    expect(arrivalDelay({ duration: 60_000, elapsed: 15_000 })).toBe(45_000);
    expect(arrivalDelay({ duration: 1000, elapsed: 5000 })).toBe(0);
    expect(await armArrival({ duration: 1000, elapsed: 0 }, "Keep")).toBe(false);
  });
});
