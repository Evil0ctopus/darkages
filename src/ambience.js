// Procedural soundscapes per biome. `layers` are looping filtered noise (optionally swelling with a slow LFO);
// `blips` are random one-off sounds (gulls, drips, crickets...) fired every `every` [min, max] seconds with pitch jitter.
const chirp = (f, to, d, v, type = "sine", at = 0) => ({ f, to, d, v, type, at });
const tick = (f, d, v, at = 0) => ({ f, d, v, at, noise: true, filter: "bandpass" });

export const AMBIENCE = {
  coast: {
    layers: [
      { filter: "lowpass", f: 520, q: 0.6, gain: 0.2, lfo: { rate: 0.11, depth: 0.7 } },
      { filter: "highpass", f: 3200, q: 0.5, gain: 0.025, lfo: { rate: 0.13, depth: 0.8 } },
    ],
    blips: { every: [6, 14], sounds: [[chirp(1500, 1100, 0.18, 0.05, "triangle"), chirp(1300, 900, 0.22, 0.05, "triangle", 0.25)]] },
  },
  forest: {
    layers: [{ filter: "bandpass", f: 650, q: 0.4, gain: 0.1, lfo: { rate: 0.07, depth: 0.6 } }],
    blips: {
      every: [1.5, 5],
      sounds: [
        [chirp(3300, 3300, 0.05, 0.03), chirp(3300, 3300, 0.05, 0.03, "sine", 0.1), chirp(3300, 3300, 0.05, 0.03, "sine", 0.2)],
        [chirp(1900, 2600, 0.12, 0.035, "sine"), chirp(2600, 2000, 0.14, 0.035, "sine", 0.14)],
      ],
    },
  },
  ruins: {
    layers: [{ filter: "lowpass", f: 320, q: 0.5, gain: 0.18, lfo: { rate: 0.05, depth: 0.7 } }],
    blips: { every: [4, 10], sounds: [[chirp(950, 420, 0.12, 0.05, "sine")]] },
  },
  keep: {
    layers: [{ filter: "lowpass", f: 260, q: 0.5, gain: 0.2, lfo: { rate: 0.06, depth: 0.5 } }],
    blips: { every: [0.3, 1.6], sounds: [[tick(3200, 0.03, 0.05)], [tick(2400, 0.05, 0.04), tick(3600, 0.03, 0.03, 0.04)]] },
  },
  marsh: {
    layers: [{ filter: "bandpass", f: 220, q: 0.7, gain: 0.12, lfo: { rate: 0.08, depth: 0.5 } }],
    blips: {
      every: [3, 8],
      sounds: [
        [chirp(150, 230, 0.09, 0.05, "square"), chirp(150, 230, 0.09, 0.05, "square", 0.14)],
        [chirp(300, 750, 0.08, 0.04, "sine")],
      ],
    },
  },
  crypt: {
    layers: [{ filter: "lowpass", f: 190, q: 0.8, gain: 0.2, lfo: { rate: 0.04, depth: 0.6 } }],
    blips: { every: [8, 18], sounds: [[chirp(950, 420, 0.12, 0.05, "sine")], [chirp(210, 250, 2.2, 0.03, "sine")]] },
  },
  falls: {
    layers: [
      { filter: "bandpass", f: 1200, q: 0.3, gain: 0.26, lfo: { rate: 0.2, depth: 0.15 } },
      { filter: "lowpass", f: 300, q: 0.5, gain: 0.18 },
    ],
    blips: null,
  },
  spire: {
    layers: [
      { filter: "bandpass", f: 900, q: 0.3, gain: 0.14, lfo: { rate: 0.1, depth: 0.5 } },
      { filter: "lowpass", f: 220, q: 0.5, gain: 0.12 },
    ],
    blips: { every: [4, 10], sounds: [[chirp(2200, 3200, 0.5, 0.03, "sine", 0.02)]] },
  },
  caldera: {
    layers: [
      { filter: "lowpass", f: 180, q: 0.6, gain: 0.16, lfo: { rate: 0.07, depth: 0.5 } },
      { filter: "bandpass", f: 1400, q: 0.5, gain: 0.07, lfo: { rate: 0.2, depth: 0.7 } },
    ],
    blips: { every: [3, 9], sounds: [[tick(1800, 0.04, 0.08), chirp(300, 120, 0.4, 0.05, "sawtooth", 0.02)]] },
  },
  glacier: {
    layers: [
      { filter: "highpass", f: 1800, q: 0.4, gain: 0.07, lfo: { rate: 0.09, depth: 0.7 } },
      { filter: "lowpass", f: 260, q: 0.5, gain: 0.11, lfo: { rate: 0.05, depth: 0.5 } },
    ],
    blips: { every: [4, 11], sounds: [[chirp(3000, 3600, 0.6, 0.03, "sine", 0.02), tick(2600, 0.03, 0.05)]] },
  },
  quarry: {
    layers: [{ filter: "bandpass", f: 500, q: 0.4, gain: 0.09, lfo: { rate: 0.06, depth: 0.6 } }],
    blips: { every: [3, 8], sounds: [[tick(2500, 0.05, 0.07), chirp(1400, 1350, 0.25, 0.04, "sine", 0.01)]] },
  },
};
