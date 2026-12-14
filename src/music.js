// Procedural music: each theme is a small recipe; `barNotes` turns it into one bar of notes (pure and deterministic per seed).
const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
};

// root: MIDI note of the tonic. prog: chord root scale degrees, one chord per bar. density: chance a lead slot (eighth note) sounds.
export const THEMES = {
  coast: { bpm: 72, root: 57, scale: "dorian", prog: [0, 3, 4, 2], pad: "sine", bass: "sine", lead: "triangle", density: 0.35, bassPattern: "half" },
  forest: { bpm: 84, root: 55, scale: "lydian", prog: [0, 4, 5, 3], pad: "triangle", bass: "sine", lead: "triangle", density: 0.45, bassPattern: "half" },
  ruins: { bpm: 66, root: 50, scale: "minor", prog: [0, 5, 2, 6], pad: "triangle", bass: "sine", lead: "sine", density: 0.3, bassPattern: "half" },
  keep: { bpm: 92, root: 45, scale: "phrygian", prog: [0, 1, 0, 6], pad: "sawtooth", bass: "triangle", lead: "triangle", density: 0.3, bassPattern: "half", padGain: 0.35 },
  marsh: { bpm: 60, root: 52, scale: "harmonic", prog: [0, 3, 0, 4], pad: "sine", bass: "sine", lead: "sine", density: 0.2, bassPattern: "half" },
  crypt: { bpm: 58, root: 48, scale: "harmonic", prog: [0, 5, 3, 4], pad: "sine", bass: "sine", lead: "sine", density: 0.25, bassPattern: "half" },
  falls: { bpm: 78, root: 52, scale: "mixolydian", prog: [0, 4, 5, 3], pad: "triangle", bass: "sine", lead: "triangle", density: 0.5, bassPattern: "half" },
  quarry: { bpm: 88, root: 50, scale: "minor", prog: [0, 6, 5, 6], pad: "triangle", bass: "triangle", lead: "square", density: 0.3, bassPattern: "half", leadGain: 0.6 },
  spire: { bpm: 70, root: 53, scale: "lydian", prog: [0, 2, 5, 4], pad: "sine", bass: "sine", lead: "triangle", density: 0.4, bassPattern: "half", leadGain: 0.55 },
  caldera: { bpm: 84, root: 45, scale: "phrygian", prog: [0, 1, 5, 4], pad: "sawtooth", bass: "sine", lead: "triangle", density: 0.4, bassPattern: "half", padGain: 0.25, leadGain: 0.5 },
  glacier: { bpm: 66, root: 52, scale: "dorian", prog: [0, 4, 5, 3], pad: "sine", bass: "sine", lead: "triangle", density: 0.35, bassPattern: "half", padGain: 0.3, leadGain: 0.55 },
  battle: { bpm: 132, root: 50, scale: "minor", prog: [0, 0, 5, 6], pad: "sawtooth", bass: "square", lead: "square", density: 0.6, bassPattern: "eighth", drums: "battle", padGain: 0.3, leadGain: 0.7 },
  boss: { bpm: 148, root: 45, scale: "harmonic", prog: [0, 1, 5, 4], pad: "sawtooth", bass: "sawtooth", lead: "sawtooth", density: 0.7, bassPattern: "drive", drums: "boss", padGain: 0.3, leadGain: 0.6 },
};

// Which theme plays: battle music in fights, otherwise the location's theme; nothing once a result is showing.
export function themeFor({ biome, battle = false, boss = false, result = false }) {
  if (battle && result) return null;
  if (battle) return boss ? "boss" : "battle";
  return THEMES[biome] ? biome : "coast";
}

export const beatSeconds = (id) => 60 / THEMES[id].bpm;

function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hash = (s) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7);

function degreeMidi(th, d) {
  const scale = SCALES[th.scale];
  const oct = Math.floor(d / scale.length);
  return th.root + 12 * oct + scale[((d % scale.length) + scale.length) % scale.length];
}

// One 4-beat bar: [{ voice, t (beats), d (beats), midi?, v }]. Voices: pad, bass, lead, kick, snare, hat.
export function barNotes(id, bar, seed = 1) {
  const th = THEMES[id];
  const rng = rngFrom(seed * 100003 + bar * 7919 + hash(id));
  const chordRoot = th.prog[bar % th.prog.length];
  const notes = [];

  for (const step of [0, 2, 4]) notes.push({ voice: "pad", t: 0, d: 4, midi: degreeMidi(th, chordRoot + step), v: th.padGain ?? 0.5 });

  const bassMidi = degreeMidi(th, chordRoot - 7);
  const bassHits = th.bassPattern === "half" ? [[0, 1.8], [2, 1.8]]
    : th.bassPattern === "eighth" ? Array.from({ length: 8 }, (_, i) => [i * 0.5, 0.4])
      : [[0, 0.7], [0.75, 0.2], [1, 0.7], [1.75, 0.2], [2, 0.7], [2.5, 0.4], [3, 0.7], [3.5, 0.4]];
  for (const [t, d] of bassHits) notes.push({ voice: "bass", t, d, midi: bassMidi + (th.bassPattern !== "half" && t % 1 !== 0 ? 12 : 0), v: 0.7 });

  // Lead: a gentle random walk over the scale that favours chord tones on the beat.
  let deg = chordRoot + 7 + [0, 2, 4][Math.floor(rng() * 3)];
  for (let slot = 0; slot < 8; slot++) {
    if (rng() >= th.density) continue;
    const onBeat = slot % 2 === 0;
    deg = onBeat && rng() < 0.6 ? chordRoot + 7 + [0, 2, 4, 7][Math.floor(rng() * 4)] : deg + Math.round((rng() - 0.5) * 4);
    deg = Math.min(chordRoot + 14, Math.max(chordRoot + 3, deg));
    const long = rng() < 0.35 && slot < 7;
    notes.push({ voice: "lead", t: slot * 0.5, d: long ? 1 : 0.5, midi: degreeMidi(th, deg), v: th.leadGain ?? 1 });
    if (long) slot++;
  }

  if (th.drums) {
    const fast = th.drums === "boss";
    for (const t of fast ? [0, 1.5, 2, 3.5] : [0, 2]) notes.push({ voice: "kick", t, d: 0.2, v: 1 });
    for (const t of [1, 3]) notes.push({ voice: "snare", t, d: 0.2, v: 0.8 });
    const hatStep = fast ? 0.25 : 0.5;
    for (let t = 0; t < 4; t += hatStep) notes.push({ voice: "hat", t, d: 0.05, v: t % 1 === 0 ? 0.4 : 0.7 });
  }
  return notes;
}

export const midiHz = (m) => 440 * 2 ** ((m - 69) / 12);
