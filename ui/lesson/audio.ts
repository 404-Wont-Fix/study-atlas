let sample: HTMLAudioElement | undefined;
export function stop() {
  window.speechSynthesis?.cancel();
  if (sample) {
    sample.pause();
    sample.onended = null;
    sample = undefined;
  }
}
export function speak(word: string, rate = 0.9, fail = () => {}) {
  stop();
  if (!window.speechSynthesis) return fail();
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = "en-US";
  utterance.rate = rate;
  utterance.onerror = (e) => {
    if (!["interrupted", "canceled"].includes(e.error)) fail();
  };
  speechSynthesis.speak(utterance);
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
  sample = new Audio("/audio/" + id + ".mp3");
  sample.onended = end;
  sample.play().catch((e) => {
    if (e.name !== "AbortError") fail();
  });
}
