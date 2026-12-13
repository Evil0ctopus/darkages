// Tiny synthesized sound effects (no audio assets). Muted state is persisted; audio starts after a user gesture.
const KEY = "darkages-muted";
const VOL_KEY = "darkages-volume";

export const SOUNDS = {
  hit: [{ f: 180, to: 70, d: 0.14, type: "sawtooth", v: 0.18 }],
  heal: [{ f: 520, d: 0.1, type: "sine", v: 0.15 }, { f: 780, d: 0.16, at: 0.09, type: "sine", v: 0.15 }],
  death: [{ f: 220, to: 40, d: 0.4, type: "square", v: 0.15 }],
  win: [{ f: 392, d: 0.14, type: "square", v: 0.12 }, { f: 523, d: 0.14, at: 0.14, type: "square", v: 0.12 }, { f: 659, d: 0.3, at: 0.28, type: "square", v: 0.12 }],
  lose: [{ f: 330, d: 0.25, type: "triangle", v: 0.15 }, { f: 262, d: 0.25, at: 0.25, type: "triangle", v: 0.15 }, { f: 196, d: 0.45, at: 0.5, type: "triangle", v: 0.15 }],
  arrive: [{ f: 660, d: 0.12, type: "triangle", v: 0.15 }, { f: 880, d: 0.25, at: 0.12, type: "triangle", v: 0.15 }],
  click: [{ f: 400, d: 0.04, type: "square", v: 0.06 }],
};

let ctx = null;
let muted = false;
let volume = 1;
try {
  muted = localStorage.getItem(KEY) === "1";
  const v = localStorage.getItem(VOL_KEY);
  if (v != null && Number.isFinite(Number(v))) volume = Math.min(1, Math.max(0, Number(v)));
} catch {}

export const isMuted = () => muted;

export function setMuted(value) {
  muted = !!value;
  try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch {}
}

export const getVolume = () => volume;

export function setVolume(value) {
  volume = Math.min(1, Math.max(0, Number(value) || 0));
  try { localStorage.setItem(VOL_KEY, String(volume)); } catch {}
}

export function play(name) {
  const notes = SOUNDS[name];
  if (muted || volume === 0 || !notes || typeof AudioContext === "undefined") return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") ctx.resume();
    const t0 = ctx.currentTime;
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = t0 + (n.at ?? 0);
      osc.type = n.type;
      osc.frequency.setValueAtTime(n.f, start);
      if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, start + n.d);
      gain.gain.setValueAtTime(Math.max(0.0002, n.v * volume), start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + n.d);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + n.d + 0.02);
    }
  } catch {}
}
