declare const prefix: string;
declare function api<T>(path: string, body: unknown): Promise<T>;
export const preset = "mimo-v2.5-tts",
  designID = preset + "-voicedesign",
  cloneID = preset + "-voiceclone";
let reference = "",
  source = "";
export function setReference(value: string) {
  source = prefix;
  reference = value;
}
export function hasReference() {
  return source === prefix && !!reference;
}
export const defaults = {
  model: designID,
  voice: "Mia",
  provider: "browser",
  accent: "en-GB",
  mood: "温和自然",
  design: "年轻的英语教师，声音温暖清亮，发音准确，辅音清晰，句子连贯。",
};
export type SpeechStyle = typeof defaults;
export const speechKey = () => prefix + "speech.v1";
export function style(): SpeechStyle {
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem(speechKey()) || "{}"),
    };
  } catch {
    return { ...defaults };
  }
}
let cancel: (() => void) | undefined;
export function stopRemote() {
  cancel?.();
}
type Hooks = {
  start?: () => void;
  done: () => void;
  fallback: (reason: string) => void;
  cancelled?: () => void;
};
export function remoteSpeech(
  text: string,
  rate: number,
  volume: number,
  hooks: Hooks,
  config = style(),
) {
  stopRemote();
  if (config.provider === "browser" || !text.trim() || volume <= 0)
    return false;
  if (config.model === cloneID && !hasReference()) {
    hooks.fallback("请重新选择参考音频");
    return true;
  }
  const owner = prefix;
  let ended = false,
    url = "",
    track: HTMLAudioElement | undefined;
  let timer = window.setTimeout(() => finish("语音请求超时"), 15000);
  function finish(reason = "", cancelled = false) {
    if (ended) return;
    ended = true;
    clearTimeout(timer);
    cancel = undefined;
    if (track) {
      track.onended = track.onerror = null;
      track.pause();
      track.removeAttribute("src");
    }
    if (url) URL.revokeObjectURL(url);
    if (cancelled || owner !== prefix) hooks.cancelled?.();
    else if (reason) hooks.fallback(reason);
    else hooks.done();
  }
  cancel = () => finish("", true);
  void api<{ audio: string; mime: string }>("speech/play", {
    provider: config.provider,
    model: config.model,
    accent: config.accent,
    mood: config.mood,
    ...(config.model === cloneID
      ? { reference }
      : config.model === preset
        ? { voice: config.voice }
        : { design: config.design }),
    text,
    rate,
  })
    .then(async (result) => {
      if (ended) return;
      if (owner !== prefix) return finish("", true);
      if (!result.audio || result.mime !== "audio/wav") throw Error("音频无效");
      const bytes = Uint8Array.from(atob(result.audio), (c) => c.charCodeAt(0));
      url = URL.createObjectURL(new Blob([bytes], { type: result.mime }));
      track = new Audio(url);
      track.volume = volume;
      track.playbackRate = Math.max(
        0.5,
        Math.min(1.5, rate / (rate < 0.8 ? 0.8 : rate > 1.15 ? 1.15 : 1)),
      );
      track.onended = () => finish();
      track.onerror = () => finish("音频无法解码");
      await track.play();
      if (ended) return;
      clearTimeout(timer);
      timer = window.setTimeout(
        () => finish("播放超时"),
        Math.max(30000, text.length * 1400),
      );
      hooks.start?.();
    })
    .catch((e) => finish(e instanceof Error ? e.message : "语音请求失败"));
  return true;
}
