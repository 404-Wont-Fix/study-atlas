import { audioPrefs } from "./prefs";

export type Playing = "tts" | "sample" | null;

let sample: HTMLAudioElement | undefined;
let current: Playing = null;
const listeners = new Set<(state: Playing) => void>();

function notify(state: Playing) {
  current = state;
  for (const listener of listeners) listener(state);
}

export function subscribe(listener: (state: Playing) => void) {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}

export function stop() {
  window.speechSynthesis?.cancel();
  if (sample) {
    sample.pause();
    sample.onended = null;
    sample = undefined;
  }
  if (current) notify(null);
}

function voice(uri: string) {
  if (!uri || !window.speechSynthesis) return undefined;
  return window.speechSynthesis
    .getVoices()
    .find((item) => item.voiceURI === uri);
}

export function speak(word: string, rate?: number, fail = () => {}) {
  if (!window.speechSynthesis) return fail();
  const busy = current !== null;
  stop();
  const prefs = audioPrefs();
  const start = () => {
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = "en-US";
    utterance.rate = rate ?? prefs.rate;
    utterance.volume = prefs.volume;
    const picked = voice(prefs.uri);
    if (picked) utterance.voice = picked;
    utterance.onstart = () => notify("tts");
    utterance.onend = () => {
      if (current === "tts") notify(null);
    };
    utterance.onerror = (e) => {
      if (current === "tts") notify(null);
      if (!["interrupted", "canceled"].includes(e.error)) fail();
    };
    speechSynthesis.speak(utterance);
    notify("tts");
  };
  // Chromium drops the new utterance's rate if speak() runs in the same task
  // as cancel(), so let the queue settle first.
  if (busy) window.setTimeout(start, 60);
  else start();
}

export const sounds: Record<string, string> = {
  k: "k",
  æ: "ae",
  t: "t",
  ʌ: "uh",
  p: "p",
  m: "m",
  s: "s",
  b: "b",
  d: "d",
  f: "f",
  n: "n",
  l: "l",
  ʃ: "sh",
  ɪ: "i",
  e: "e",
};

export function playPart(sound: string, end: () => void, fail: () => void) {
  stop();
  const id = sounds[sound.replaceAll("/", "")];
  if (!id) return fail();
  const prefs = audioPrefs();
  sample = new Audio("/audio/" + id + ".mp3");
  sample.volume = prefs.volume;
  sample.onplay = () => notify("sample");
  sample.onended = () => {
    if (sample) sample = undefined;
    notify(null);
    end();
  };
  sample.play().catch((e: DOMException) => {
    if (sample) sample = undefined;
    if (current === "sample") notify(null);
    if (e.name !== "AbortError") fail();
  });
}
