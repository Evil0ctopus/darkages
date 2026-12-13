import { describe, it, expect } from "vitest";
import { arrivedAt, notifyArrival } from "../src/notify.js";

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
