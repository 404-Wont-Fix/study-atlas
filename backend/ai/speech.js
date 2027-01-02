import { encryptSecret, decryptSecret } from "./crypto.js";
const preset = "mimo-v2.5-tts",
  designID = preset + "-voicedesign",
  cloneID = preset + "-voiceclone";
const voices = [
  "Mia",
  "Chloe",
  "Milo",
  "Dean",
  "mimo_default",
  "冰糖",
  "茉莉",
  "苏打",
  "白桦",
];
function checkReference(ref) {
  if (typeof ref !== "string" || ref.length > 10000032) fail("参考音频过大");
  const [head, body, extra] = ref.split(",");
  if (
    extra !== undefined ||
    !body ||
    body.length > 10000000 ||
    body.length % 4 ||
    !/^[a-zA-Z0-9+/]+={0,2}$/.test(body)
  )
    fail("无效的音频编码");
  const h = atob(body.slice(0, 16));
  const wav =
    head === "data:audio/wav;base64" &&
    h.startsWith("RIFF") &&
    h.slice(8, 12) === "WAVE";
  const mp3 =
    ["data:audio/mpeg;base64", "data:audio/mp3;base64"].includes(head) &&
    (h.startsWith("ID3") ||
      (h.charCodeAt(0) === 255 && (h.charCodeAt(1) & 224) === 224));
  if (!wav && !mp3) fail("参考音频必须是 WAV 或 MP3");
}
const fail = (message, status = 400) => {
  throw Object.assign(new Error(message), { status, safeSpeech: true });
};
function provider(base, keyPattern) {
  return {
  async synthesize(
    key,
    { text, design, accent, mood, rate, model, voice, reference },
  ) {
    if (keyPattern && !keyPattern.test(key)) fail("Token Plan Key 需以 tp- 或 ttp- 开头");
    const audioOptions = { format: "wav" };
    if (model === preset) {
      if (!voices.includes(voice)) fail("请选择预置音色");
      audioOptions.voice = voice;
    } else if (model === cloneID) {
      checkReference(reference);
      audioOptions.voice = reference;
    } else if (model === designID) {
      if (typeof design !== "string" || !design.trim() || design.length > 500)
        fail("请填写音色描述");
      audioOptions.optimize_text_preview = false;
    } else fail("未知的语音模型");
    const style = [
      model === designID ? design : "",
      accent === "en-US" ? "美式英语。" : "英式英语。",
      "语气" + mood + "。",
      rate < 0.8
        ? "放慢速度，清晰分读。"
        : rate > 1.15
          ? "语速稍快。"
          : "自然语速。",
      "只朗读原文，不解释，不添加内容。",
    ].join(" ");
    const request = await fetch(
      base + "/chat/completions",
      {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(13500),
        headers: {
          "api-key": key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          stream: false,
          messages: [
            { role: "user", content: style },
            { role: "assistant", content: text },
          ],
          audio: audioOptions,
        }),
      },
    );
    if (!request.ok)
      fail(
        request.status === 429
          ? "语音服务限流或额度不足"
          : [401, 403].includes(request.status)
            ? "语音密钥或模型权限异常"
            : "语音服务暂不可用",
        502,
      );
    const audio = (await request.json()).choices?.[0]?.message?.audio?.data;
    if (
      typeof audio !== "string" ||
      audio.length < 60 ||
      audio.length > 16000000 ||
      !audio.startsWith("UklGR")
    )
      fail("没有收到有效的 WAV 音频", 502);
    return { audio, mime: "audio/wav" };
  },
  };
}
const providers = new Map([
  ["mimo", provider("https://api.xiaomimimo.com/v1")],
  ["mimoToken", provider("https://token-plan-cn.xiaomimimo.com/v1", /^(tp|ttp)-/)],
]);
export async function speechRoute(db, env, path, post, data, reply) {
  try {
    const id = post ? data.provider : "mimo";
    const provider = providers.get(id);
    if (!provider) fail("未知的语音服务");
    const config = path === "speech/config";
    if (!post && !config) fail("请使用 POST", 405);
    if (config && post && !data.check) {
      if (!data.remove && (!env.AI_SECRET || env.AI_SECRET.length < 16))
        fail("请在后端配置至少 16 位 AI_SECRET", 503);
      if (
        !data.remove &&
        (typeof data.key !== "string" || !/^[!-~]{8,512}$/.test(data.key))
      )
        fail("请检查 API Key");
      if (!data.remove && id === "mimoToken" && !/^(tp|ttp)-/.test(data.key))
        fail("Token Plan 的 Key 需以 tp- 或 ttp- 开头");
      await db
        .prepare(
          "CREATE TABLE IF NOT EXISTS speech_keys(provider TEXT PRIMARY KEY, encrypted TEXT NOT NULL)",
        )
        .run();
      if (data.remove)
        await db
          .prepare("DELETE FROM speech_keys WHERE provider=?")
          .bind(id)
          .run();
      else
        await db
          .prepare(
            "INSERT INTO speech_keys(provider,encrypted) VALUES(?,?) ON CONFLICT(provider) DO UPDATE SET encrypted=excluded.encrypted",
          )
          .bind(id, await encryptSecret(data.key, env.AI_SECRET))
          .run();
    }
    const table = await db
      .prepare(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='speech_keys'",
      )
      .first();
    const row =
      table &&
      (await db
        .prepare("SELECT encrypted FROM speech_keys WHERE provider=?")
        .bind(id)
        .first());
    if (config)
      return reply({
        configured: !!row,
        ready: !!env.AI_SECRET && env.AI_SECRET.length >= 16,
        models: [preset, designID, cloneID],
      });
    if (!row) fail("请先保存语音密钥", 409);
    const { text, design, mood, accent, rate } = data;
    if (
      ![text, mood].every((v) => typeof v === "string" && v.trim()) ||
      text.length > 1200 ||
      mood.length > 40 ||
      !["en-US", "en-GB"].includes(accent) ||
      !Number.isFinite(rate) ||
      rate < 0.2 ||
      rate > 2
    )
      fail("请检查朗读内容和音色设置");
    const key = await decryptSecret(row.encrypted, env.AI_SECRET);
    return reply(await provider.synthesize(key, data));
  } catch (e) {
    return reply(
      {
        error: e.safeSpeech ? e.message : "语音服务异常，请检查配置或稍后再试",
      },
      e.safeSpeech ? e.status : 502,
    );
  }
}
