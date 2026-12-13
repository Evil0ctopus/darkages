import { describe, it, expect } from "vitest";
import { ensureGoals, goalList, claimGoal, dayIndex, weekIndex, DAY_MS, unclaimedGoals } from "../src/goals.js";
import { ascend } from "../src/prestige.js";

const MON = Date.UTC(2026, 0, 5, 12); // a Monday
const start = () => ensureGoals({ gold: 0, inventory: {}, party: [{ id: "knight", xp: 100 }], skills: { mining: 50 }, stats: { battles: 4 } }, MON);

describe("daily and weekly goals", () => {
  it("measures growth since the period began", () => {
    const s = start();
    expect(goalList(s).every((g) => g.have === 0)).toBe(true);
    const played = { ...s, stats: { battles: 12 }, skills: { mining: 300 } };
    const g = Object.fromEntries(goalList(played).map((x) => [x.id, x]));
    expect(g["daily:wins"]).toMatchObject({ have: 5, need: 5, done: true });
    expect(g["daily:skillXp"].have).toBe(250);
    expect(g["weekly:wins"]).toMatchObject({ have: 8, done: false });
  });

  it("pays once, and weekly goals add a rift key", () => {
    const played = { ...start(), stats: { battles: 40 } };
    const paid = claimGoal(played, "weekly:wins");
    expect(paid.gold).toBe(400);
    expect(paid.inventory.rift_key).toBe(1);
    expect(claimGoal(paid, "weekly:wins")).toBe(paid);
    expect(claimGoal(start(), "daily:wins")).toEqual(start());
    expect(unclaimedGoals(played)).toBe(2);
  });

  it("resets daily goals each day and weekly goals on Monday", () => {
    const s = claimGoal({ ...start(), stats: { battles: 40 } }, "daily:wins");
    expect(ensureGoals(s, MON + 1000)).toBe(s);
    const tomorrow = ensureGoals(s, MON + DAY_MS);
    expect(dayIndex(MON + DAY_MS)).toBe(dayIndex(MON) + 1);
    expect(goalList(tomorrow).find((g) => g.id === "daily:wins")).toMatchObject({ have: 0, claimed: false });
    expect(tomorrow.goals.week).toBe(s.goals.week);
    const nextWeek = ensureGoals(s, MON + 7 * DAY_MS);
    expect(weekIndex(MON + 7 * DAY_MS)).toBe(weekIndex(MON) + 1);
    expect(nextWeek.goals.claimed).toEqual([]);
  });

  it("cannot be re-claimed by ascending", () => {
    const s = claimGoal({ ...start(), stats: { battles: 40 }, quests: { done: ["ember_drake"] }, location: "keep", lastTick: 1 }, "daily:wins");
    const next = ensureGoals(ascend(s, "harbor", 5), MON);
    expect(goalList(next).find((g) => g.id === "daily:wins")).toMatchObject({ claimed: true, have: 0 });
  });
});
