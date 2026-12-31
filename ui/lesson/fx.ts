import { audioPrefs, fxOn } from "./prefs";

type Kind = "ok" | "no" | "tick" | "level";

const notes: Record<Kind, number[]> = {
  ok: [660, 880],
  no: [220, 180],
  tick: [520],
  level: [660, 880, 1046],
};

let ctx: AudioContext | undefined;

function audio(): AudioContext | undefined {
  if (!fxOn()) return undefined;
  const prefs = audioPrefs();
  if (prefs.effect <= 0) return undefined;
  if (!ctx) {
    const Ctor = window.AudioContext;
    if (!Ctor) return undefined;
    try {
      ctx = new Ctor();
    } catch {
      return undefined;
    }
  }
  return ctx;
}

export function chime(kind: Kind) {
  const context = audio();
  if (!context) return;
  const gain = Math.min(0.12, 0.14 * audioPrefs().effect);
  const start = context.currentTime;
  notes[kind].forEach((freq, i) => {
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const at = start + i * 0.09;
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(gain, at + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    osc.connect(amp).connect(context.destination);
    osc.start(at);
    osc.stop(at + 0.18);
  });
}
