// Fully synthesized audio (no asset files): sound effects, per-biome ambience and procedural music, each on its own volume bus.
// Browsers only allow audio after a user gesture, so nothing starts until `unlock()` is called from one.
import { THEMES, themeFor, barNotes, beatSeconds, midiHz } from "./music.js";
import { AMBIENCE } from "./ambience.js";

const KEYS = { muted: "darkages-muted", master: "darkages-volume", sfx: "darkages-vol-sfx", music: "darkages-vol-music", ambience: "darkages-vol-amb" };
const DEFAULTS = { master: 1, sfx: 1, music: 0.6, ambience: 0.7 };
export const CHANNELS = ["sfx", "music", "ambience"];

const tone = (f, d, type, v, at, to) => ({ f, d, type, v, ...(at ? { at } : {}), ...(to ? { to } : {}) });
const noise = (f, d, v, filter = "bandpass", at, to) => ({ noise: true, f, d, v, filter, ...(at ? { at } : {}), ...(to ? { to } : {}) });

export const SOUNDS = {
  hit: [tone(180, 0.14, "sawtooth", 0.18, 0, 70), noise(900, 0.08, 0.12)],
  crit: [tone(220, 0.2, "sawtooth", 0.2, 0, 60), noise(1200, 0.12, 0.16), tone(880, 0.12, "square", 0.1, 0.03)],
  slash: [noise(5000, 0.16, 0.16, "highpass", 0, 1500), tone(700, 0.1, "sawtooth", 0.06, 0, 200)],
  arrow: [noise(2200, 0.18, 0.12, "bandpass", 0, 700), tone(900, 0.2, "sine", 0.07, 0, 280)],
  magic: [tone(600, 0.12, "sine", 0.12, 0, 900), tone(900, 0.12, "sine", 0.1, 0.08, 1300), tone(1300, 0.25, "triangle", 0.09, 0.16, 1700)],
  fire: [noise(1400, 0.45, 0.22, "lowpass", 0, 250), tone(120, 0.4, "sawtooth", 0.1, 0, 70)],
  heal: [tone(520, 0.1, "sine", 0.15), tone(780, 0.16, "sine", 0.15, 0.09)],
  buff: [tone(440, 0.1, "sine", 0.12), tone(554, 0.1, "sine", 0.12, 0.08), tone(659, 0.2, "sine", 0.12, 0.16)],
  poison: [tone(210, 0.3, "sawtooth", 0.09, 0, 120), tone(160, 0.3, "triangle", 0.1, 0.05, 110)],
  stun: [tone(300, 0.08, "square", 0.1), tone(220, 0.08, "square", 0.1, 0.09), tone(300, 0.08, "square", 0.1, 0.18)],
  death: [tone(220, 0.4, "square", 0.15, 0, 40), noise(300, 0.35, 0.1, "lowpass")],
  step: [noise(320, 0.05, 0.09, "bandpass")],
  turn: [tone(620, 0.07, "sine", 0.08)],
  win: [tone(392, 0.14, "square", 0.12), tone(523, 0.14, "square", 0.12, 0.14), tone(659, 0.14, "square", 0.12, 0.28), tone(784, 0.4, "square", 0.12, 0.42)],
  lose: [tone(330, 0.25, "triangle", 0.15), tone(262, 0.25, "triangle", 0.15, 0.25), tone(196, 0.45, "triangle", 0.15, 0.5)],
  levelup: [tone(523, 0.1, "square", 0.1), tone(659, 0.1, "square", 0.1, 0.09), tone(784, 0.1, "square", 0.1, 0.18), tone(1047, 0.35, "square", 0.1, 0.27)],
  quest: [tone(392, 0.15, "triangle", 0.16), tone(494, 0.15, "triangle", 0.16, 0.14), tone(587, 0.15, "triangle", 0.16, 0.28), tone(784, 0.4, "triangle", 0.16, 0.42)],
  achievement: [tone(659, 0.12, "square", 0.09), tone(784, 0.12, "square", 0.09, 0.11), tone(988, 0.12, "square", 0.09, 0.22), tone(1319, 0.4, "square", 0.09, 0.33), tone(2637, 0.5, "sine", 0.05, 0.33)],
  coin: [tone(988, 0.06, "sine", 0.12), tone(1319, 0.25, "sine", 0.12, 0.06)],
  gather: [noise(800, 0.12, 0.14, "lowpass"), tone(300, 0.1, "triangle", 0.1)],
  craft: [noise(2500, 0.05, 0.14), tone(700, 0.18, "sine", 0.1, 0.01), noise(2500, 0.05, 0.14, "bandpass", 0.16), tone(900, 0.22, "sine", 0.1, 0.17)],
  event: [tone(330, 0.18, "triangle", 0.14), tone(415, 0.18, "triangle", 0.14, 0.15), tone(494, 0.3, "triangle", 0.14, 0.3)],
  depart: [tone(440, 0.1, "triangle", 0.12), tone(330, 0.2, "triangle", 0.12, 0.1)],
  arrive: [tone(660, 0.12, "triangle", 0.15), tone(880, 0.25, "triangle", 0.15, 0.12)],
  tab: [tone(520, 0.03, "square", 0.05)],
  click: [tone(400, 0.04, "square", 0.06)],
  error: [tone(160, 0.14, "square", 0.1)],
};

const read = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    const n = v == null ? NaN : Number(v);
    return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback;
  } catch { return fallback; }
};
const vols = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, read(KEYS[k], DEFAULTS[k])]));
let muted = false;
try { muted = localStorage.getItem(KEYS.muted) === "1"; } catch {}

let ctx = null;
let unlocked = false;
let master = null;
const buses = {};
let noiseBuf = null;
let scene = null;
let curTheme = null;
let curAmbience = null;
let music = null;
let amb = null;

const store = (key, value) => { try { localStorage.setItem(key, String(value)); } catch {} };
const clamp01 = (v) => Math.min(1, Math.max(0, Number(v) || 0));

export const isMuted = () => muted;
export const getVolume = () => vols.master;
export const getChannelVolume = (ch) => vols[ch];

function applyVolumes() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(muted ? 0 : vols.master, t, 0.03);
  for (const ch of CHANNELS) buses[ch].gain.setTargetAtTime(vols[ch] * (ch === "ambience" && scene?.battle ? 0.35 : 1), t, 0.05);
}

export function setMuted(value) {
  muted = !!value;
  store(KEYS.muted, muted ? 1 : 0);
  applyVolumes();
}

export function setVolume(value) {
  vols.master = clamp01(value);
  store(KEYS.master, vols.master);
  applyVolumes();
}

export function setChannelVolume(ch, value) {
  if (!CHANNELS.includes(ch)) return;
  vols[ch] = clamp01(value);
  store(KEYS[ch], vols[ch]);
  applyVolumes();
}

function ensure() {
  if (ctx) return ctx;
  if (!unlocked || typeof AudioContext === "undefined") return null;
  try {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.connect(ctx.destination);
    for (const ch of CHANNELS) {
      buses[ch] = ctx.createGain();
      buses[ch].connect(master);
    }
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    applyVolumes();
  } catch {
    ctx = null;
  }
  return ctx;
}

// Schedules one note (oscillator or filtered noise) with a short envelope; `k` shifts pitch.
function voice(n, dest, t0, k = 1) {
  const start = t0 + (n.at ?? 0);
  const end = start + n.d;
  let src;
  let head;
  if (n.noise) {
    src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    head = ctx.createBiquadFilter();
    head.type = n.filter ?? "bandpass";
    head.frequency.setValueAtTime(n.f * k, start);
    if (n.to) head.frequency.exponentialRampToValueAtTime(n.to * k, end);
    head.Q.value = n.q ?? 1;
    src.connect(head);
  } else {
    src = ctx.createOscillator();
    src.type = n.type ?? "sine";
    src.frequency.setValueAtTime(n.f * k, start);
    if (n.to) src.frequency.exponentialRampToValueAtTime(n.to * k, end);
    head = src;
  }
  const gain = ctx.createGain();
  if (n.a) {
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(n.v, start + n.a);
  } else {
    gain.gain.setValueAtTime(Math.max(0.0002, n.v), start);
  }
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  head.connect(gain).connect(dest);
  src.start(start);
  src.stop(end + 0.03);
}

export function play(name, delay = 0) {
  const notes = SOUNDS[name];
  if (!notes || muted || !ensure()) return;
  try {
    if (ctx.state === "suspended") ctx.resume();
    const t0 = ctx.currentTime + delay;
    for (const n of notes) voice(n, buses.sfx, t0);
  } catch {}
}

// ---- Music ----------------------------------------------------------------------------------
function scheduleMusicNote(m, n, t0, beat) {
  const th = THEMES[m.id];
  const start = t0 + n.t * beat;
  const d = n.d * beat;
  let spec;
  switch (n.voice) {
    case "pad": spec = { f: midiHz(n.midi), d, type: th.pad, v: 0.045 * n.v, a: 0.5 }; break;
    case "bass": spec = { f: midiHz(n.midi), d, type: th.bass, v: 0.1 * n.v, a: 0.01 }; break;
    case "lead": spec = { f: midiHz(n.midi + 12), d, type: th.lead, v: 0.06 * n.v, a: 0.01 }; break;
    case "kick": spec = { f: 150, to: 45, d: 0.18, type: "sine", v: 0.25 * n.v }; break;
    case "snare": spec = { noise: true, filter: "highpass", f: 1500, d: 0.13, v: 0.1 * n.v }; break;
    default: spec = { noise: true, filter: "highpass", f: 7000, d: 0.04, v: 0.04 * n.v };
  }
  voice({ ...spec, d: Math.max(0.03, spec.d) }, m.out, start);
}

function pump(m) {
  if (!ctx || ctx.state !== "running") return;
  const beat = beatSeconds(m.id);
  while (m.next < ctx.currentTime + 0.8) {
    for (const n of barNotes(m.id, m.bar, m.seed)) scheduleMusicNote(m, n, m.next, beat);
    m.next += beat * 4;
    m.bar++;
  }
}

function fadeOutAndRelease(out, seconds, release) {
  const t = ctx.currentTime;
  out.gain.cancelScheduledValues(t);
  out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), t);
  out.gain.linearRampToValueAtTime(0.0001, t + seconds);
  setTimeout(release, (seconds + 0.3) * 1000);
}

function stopMusic() {
  const m = music;
  music = null;
  curTheme = null;
  if (!m) return;
  clearInterval(m.timer);
  fadeOutAndRelease(m.out, 1.2, () => m.out.disconnect());
}

function startMusic(id) {
  stopMusic();
  curTheme = id;
  if (!id) return;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, ctx.currentTime);
  out.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.5);
  out.connect(buses.music);
  const m = { id, out, bar: 0, next: ctx.currentTime + 0.1, seed: (Math.random() * 1e6) | 0 };
  m.timer = setInterval(() => pump(m), 150);
  music = m;
  pump(m);
}

// ---- Ambience -------------------------------------------------------------------------------
function stopAmbience() {
  const a = amb;
  amb = null;
  curAmbience = null;
  if (!a) return;
  clearTimeout(a.timer);
  fadeOutAndRelease(a.out, 1.5, () => {
    for (const n of a.sources) { try { n.stop(); } catch {} }
    a.out.disconnect();
  });
}

function startAmbience(biome) {
  stopAmbience();
  curAmbience = biome;
  const def = AMBIENCE[biome];
  if (!def) return;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, ctx.currentTime);
  out.gain.linearRampToValueAtTime(1, ctx.currentTime + 2);
  out.connect(buses.ambience);
  const a = { out, sources: [], timer: null };
  for (const layer of def.layers) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const flt = ctx.createBiquadFilter();
    flt.type = layer.filter;
    flt.frequency.value = layer.f;
    flt.Q.value = layer.q;
    const g = ctx.createGain();
    const depth = layer.lfo?.depth ?? 0;
    g.gain.value = layer.gain * (1 - depth / 2);
    src.connect(flt).connect(g).connect(out);
    src.start(0, Math.random() * 1.5);
    a.sources.push(src);
    if (layer.lfo) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = layer.lfo.rate;
      const lg = ctx.createGain();
      lg.gain.value = layer.gain * (depth / 2);
      lfo.connect(lg).connect(g.gain);
      lfo.start();
      a.sources.push(lfo);
    }
  }
  if (def.blips) {
    const [lo, hi] = def.blips.every;
    const next = () => {
      a.timer = setTimeout(() => {
        if (amb !== a || !ctx) return;
        if (ctx.state === "running") {
          const s = def.blips.sounds[Math.floor(Math.random() * def.blips.sounds.length)];
          const k = 0.88 + Math.random() * 0.24;
          for (const n of s) voice(n, out, ctx.currentTime, k);
        }
        next();
      }, (lo + Math.random() * (hi - lo)) * 1000);
    };
    next();
  }
  amb = a;
}

// Tells the engine where the player is and what is going on; music and ambience crossfade to match.
export function setScene(next) {
  scene = next;
  if (!ctx) return;
  const theme = themeFor(next);
  if (theme !== curTheme) startMusic(theme);
  if (next.biome !== curAmbience) startAmbience(next.biome);
  applyVolumes();
}

// Call from a user gesture: creates/resumes the audio context and starts the current scene.
export function unlock() {
  unlocked = true;
  if (!ensure()) return;
  if (ctx.state === "suspended") ctx.resume();
  if (scene) setScene(scene);
}

if (typeof document !== "undefined") {
  // Save CPU and avoid sound from a background tab.
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });
}
