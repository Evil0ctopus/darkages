import { describe, it, expect } from "vitest";
import { nextStep } from "../src/guide.js";
import { claim, questDefs } from "../src/quests.js";
import world from "../data/locations.json";

const base = { location: "harbor", party: [{ id: "knight", xp: 0 }], inventory: {}, quests: { done: [] } };

describe("next-step guide", () => {
  it("asks for a hero first and stays quiet while busy", () => {
    expect(nextStep({ ...base, party: [] }).text).toMatch(/hero/);
    expect(nextStep({ ...base, travel: { to: "forest" } })).toBeNull();
  });

  it("points the first quest at where to get its item, then at claiming it", () => {
    const s = nextStep(base);
    expect(s.text).toMatch(/minnow/i);
    expect(s.text).toMatch(/0\/5/);
    expect(s.tab).toBe("here");
    const ready = nextStep({ ...base, inventory: { minnow: 5 } });
    expect(ready).toMatchObject({ tab: "quests" });
    expect(nextStep({ ...base, location: "forest", inventory: { minnow: 5 } })).toMatchObject({ tab: "world" });
  });

  it("walks through party and fight objectives and finishes with an endgame hint", () => {
    let s = { ...base, inventory: { minnow: 5 } };
    s = claim(s, "first_catch");
    expect(nextStep(s)).toMatchObject({ tab: "party" });
    s = { ...s, party: [{ id: "knight" }, { id: "archer" }] };
    s = claim(s, "muster");
    const step = nextStep(s);
    expect(step.text).toMatch(/win|collect|raise|recruit/i);
    const done = { ...base, quests: { done: Object.keys(questDefs) } };
    expect(nextStep(done).text).toMatch(/Rift/);
  });

  it("every quest produces a hint that names real places", () => {
    for (const id of Object.keys(questDefs)) {
      const done = Object.keys(questDefs).filter((q) => q !== id && (questDefs[id].requires ?? []).includes(q));
      const step = nextStep({ ...base, location: questDefs[id].at, quests: { done } }, { [id]: questDefs[id] });
      expect(step?.text, id).toBeTruthy();
      expect(step.text).not.toMatch(/undefined/);
      expect(world.locations[questDefs[id].at]).toBeDefined();
    }
  });
});
