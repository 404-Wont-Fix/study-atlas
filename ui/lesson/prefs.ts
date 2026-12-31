export type AudioPrefs = {
  rate: number;
  slow: number;
  volume: number;
  effect: number;
  uri: string;
};

const defaults: AudioPrefs = {
  rate: 0.95,
  slow: 0.55,
  volume: 1,
  effect: 0.45,
  uri: "",
};

function clamp(n: number, min: number, max: number, fallback: number) {
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export function audioPrefs(): AudioPrefs {
  try {
    const raw = localStorage.getItem("atlas.audio6");
    if (!raw) return { ...defaults };
    const parsed: Partial<AudioPrefs> = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return { ...defaults };
    return {
      rate: clamp(Number(parsed.rate), 0.5, 1.5, defaults.rate),
      slow: clamp(Number(parsed.slow), 0.35, 0.9, defaults.slow),
      volume: clamp(Number(parsed.volume), 0, 1, defaults.volume),
      effect: clamp(Number(parsed.effect), 0, 1, defaults.effect),
      uri: typeof parsed.uri === "string" ? parsed.uri : "",
    };
  } catch {
    return { ...defaults };
  }
}

export function fxOn() {
  try {
    return localStorage.getItem("atlas.chime5") === "yes";
  } catch {
    return false;
  }
}

export function calm() {
  return (
    document.documentElement.classList.contains("calm") ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
