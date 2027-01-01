import { remoteSpeech, stopRemote, style } from "./speech";
import { audioPrefs } from "./prefs";
import {
  assetByFile,
  audioUrl,
  classifyProbe,
  phonemeOf,
  reasonText,
  type ProbeResult,
} from "./phonemes";

export type Playing = "tts" | "sample" | null;
export type PlayFailure =
  "missing" | "empty" | "format" | "blocked" | "unknown";

let generation = 0;
let sample: HTMLAudioElement | undefined;
let current: Playing = null;
const listeners = new Set<(state: Playing) => void>();
const probes = new Map<string, Promise<ProbeResult>>();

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
  generation++;
  stopRemote();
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

export function speak(
  word: string,
  rate?: number,
  fail = () => {},
  report?: (msg: string) => void,
  config = style(),
) {
  const busy = current !== null;
  stop();
  const prefs = audioPrefs();
  const ticket = generation;
  const start = () => {
    if (ticket !== generation) return;
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      notify(null);
      fail();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(word);
    utterance.lang = config.accent;
    utterance.rate = rate ?? prefs.rate;
    utterance.volume = prefs.volume;
    const picked = voice(prefs.uri);
    if (picked) utterance.voice = picked;
    utterance.onstart = () => {
      if (ticket === generation) notify("tts");
    };
    utterance.onend = () => {
      if (ticket !== generation) return;
      if (current === "tts") notify(null);
    };
    utterance.onerror = (e) => {
      if (ticket !== generation) return;
      if (current === "tts") notify(null);
      if (!["interrupted", "canceled"].includes(e.error)) fail();
    };
    speechSynthesis.speak(utterance);
    notify("tts");
  };
  // Chromium drops the new utterance's rate if speak() runs in the same task
  // as cancel(), so let the queue settle first.
  if (!prefs.volume) {
    report?.("朗读音量为零");
    return;
  }
  if (
    remoteSpeech(
      word,
      rate ?? prefs.rate,
      prefs.volume,
      {
        start: () => report?.("正在使用 MiMo 朗读"),
        done: () => {
          if (ticket === generation) notify(null);
        },
        fallback: (reason) => {
          if (ticket !== generation) return;
          report?.(reason + "，已回退浏览器");
          start();
        },
        cancelled: () => {
          if (ticket === generation) notify(null);
        },
      },
      config,
    )
  ) {
    notify("tts");
    return;
  }
  report?.("正在使用浏览器朗读");
  if (busy) window.setTimeout(start, 60);
  else start();
}

function metadataOf(url: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio();
    let settled = false;
    const finish = (ms: number) => {
      if (settled) return;
      settled = true;
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.src = "";
      resolve(ms);
    };
    audio.preload = "metadata";
    audio.onloadedmetadata = () =>
      finish(
        Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : 0,
      );
    audio.onerror = () => finish(0);
    window.setTimeout(() => finish(0), 8000);
    audio.src = url;
  });
}

/** 探测一个音素文件：能播给时长，失败了再取 HTTP 信息区分缺文件 / 空文件 / 格式错误。 */
export function probeAudio(file: string, force = false): Promise<ProbeResult> {
  const id = String(file ?? "").trim();
  if (!id) return Promise.resolve({ state: "missing" });
  if (force) probes.delete(id);
  const cached = probes.get(id);
  if (cached) return cached;
  const task = runProbe(id);
  probes.set(id, task);
  return task;
}

async function runProbe(file: string): Promise<ProbeResult> {
  const url = audioUrl(file);
  const durationMs = await metadataOf(url);
  if (durationMs > 0) return classifyProbe({ durationMs, bytes: -1 });
  try {
    const res = await fetch(url, { cache: "no-store" });
    const blob = await res.blob();
    return classifyProbe({
      status: res.status,
      bytes: blob.size,
      contentType: res.headers.get("content-type") || "",
      error: true,
    });
  } catch {
    return { state: "missing" };
  }
}

export function clearProbeCache() {
  probes.clear();
}

/** 兼容旧调用：既接受文件 id（k、ae），也接受音素符号（/k/、ʃ）。 */
function resolveFile(value: string): string | undefined {
  const text = String(value ?? "").trim();
  if (!text) return undefined;
  const direct = assetByFile(text);
  if (direct) return direct.file;
  return phonemeOf(text)?.file;
}

export function playAudioFile(
  file: string,
  end: () => void,
  fail: (reason: PlayFailure) => void,
) {
  const id = resolveFile(file);
  if (!id) return fail("unknown");
  stop();
  const prefs = audioPrefs();
  const ticket = generation;
  sample = new Audio(audioUrl(id));
  sample.volume = prefs.volume;
  sample.onplay = () => {
    if (ticket === generation) notify("sample");
  };
  sample.onended = () => {
    if (ticket !== generation) return;
    sample = undefined;
    notify(null);
    end();
  };
  sample.play().catch((e: DOMException) => {
    if (ticket !== generation) return;
    sample = undefined;
    if (current === "sample") notify(null);
    if (e.name === "AbortError") return;
    if (e.name === "NotAllowedError") return fail("blocked");
    void probeAudio(id).then((result) => {
      fail(result.state === "ok" ? "blocked" : result.state);
    });
  });
}

/** 音素播放：先按清单解析，绝不把 IPA 符号交给浏览器 TTS。 */
export function playPhoneme(
  symbol: string,
  end: () => void,
  fail: (reason: PlayFailure) => void,
) {
  const asset = phonemeOf(symbol);
  if (!asset) return fail("unknown");
  playAudioFile(asset.file, end, fail);
}

export function failureText(reason: PlayFailure): string {
  if (reason === "missing") return reasonText("missing");
  if (reason === "empty") return reasonText("empty");
  if (reason === "format") return reasonText("format");
  if (reason === "blocked") return "浏览器拦截了自动播放，点一下再试";
  return "这一段还没有对应录音，先听整词";
}
