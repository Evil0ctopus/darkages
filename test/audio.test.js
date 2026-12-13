import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("audio volume", () => {
  it("does not create an audio context when persisted volume is zero", async () => {
    const AudioContext = vi.fn();
    vi.stubGlobal("AudioContext", AudioContext);
    vi.stubGlobal("localStorage", { getItem: (key) => key === "darkages-volume" ? "0" : null });

    const { play } = await import("../src/audio.js");
    play("hit");

    expect(AudioContext).not.toHaveBeenCalled();
  });

  it("skips playback at zero while keeping positive gain ramps for nonzero volume", async () => {
    const gain = {
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
    };
    const osc = {
      frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(() => gain),
      start: vi.fn(),
      stop: vi.fn(),
    };
    const context = {
      state: "suspended",
      resume: vi.fn(),
      currentTime: 0,
      createOscillator: vi.fn(() => osc),
      createGain: vi.fn(() => gain),
      destination: {},
    };
    vi.stubGlobal("AudioContext", vi.fn(function () { return context; }));
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn() });

    const { play, setVolume } = await import("../src/audio.js");
    setVolume(0.00001);
    play("hit");
    expect(gain.gain.setValueAtTime).toHaveBeenCalledWith(0.0002, 0);
    expect(gain.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.0001, 0.14);

    setVolume(0);
    play("hit");
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(context.createOscillator).toHaveBeenCalledTimes(1);
    expect(context.createGain).toHaveBeenCalledTimes(1);
  });
});
