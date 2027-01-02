import {
  preset,
  cloneID,
  designID,
  setReference,
  hasReference,
} from "../lesson/speech";
import { useEffect, useState } from "react";
import { Volume2, Square } from "lucide-react";
import { speechKey, style, defaults } from "../lesson/speech";
import { speak, stop } from "../lesson/audio";
import "./speech.css";
declare function api<T>(path: string, body?: unknown): Promise<T>;
type Status = { configured: boolean; ready: boolean };
export function SpeechSettings() {
  const [config, set] = useState(style),
    [status, info] = useState<Status>(),
    [key, secret] = useState(""),
    [busy, lock] = useState(false),
    [text, sample] = useState("An apple, please."),
    [note, message] = useState("");
  useEffect(() => {
    let live = true;
    const check =
      config.provider === "browser"
        ? api<Status>("speech/config")
        : api<Status>("speech/config", {
            provider: config.provider,
            check: true,
          });
    check
      .then((r) => {
        if (live) info(r);
      })
      .catch(() => {
        if (live) message("无法连接语音服务，浏览器仍可用。");
      });
    return () => {
      live = false;
      stop();
    };
  }, [config.provider]);
  const [refName, refLabel] = useState(
    hasReference() ? "本页已加载参考音频" : "",
  );
  const [pending, stage] = useState("");
  const [consent, allow] = useState(hasReference());
  const clone = config.model === cloneID;
  const cloud = config.provider !== "browser";
  async function save(remove = false) {
    lock(true);
    stop();
    try {
      const next = remove ? { ...config, provider: "browser" } : config;
      if (
        !remove &&
        cloud &&
        clone &&
        (!consent || (!pending && !hasReference()))
      )
        throw Error("请先选择有使用授权的参考音频并确认");
      if (
        !remove &&
        cloud &&
        ((next.model === designID && !next.design.trim()) || !next.mood.trim())
      )
        throw Error("请填写音色和语气。");
      if (remove || (cloud && key.trim())) {
        const r = await api<Status>("speech/config", {
          provider: remove ? config.provider : next.provider,
          ...(remove ? { remove: true } : { key: key.trim() }),
        });
        info(r);
        secret("");
      } else if (cloud && !status?.configured)
        throw Error("请先填写 MiMo API Key。");
      localStorage.setItem(speechKey(), JSON.stringify(next));
      if (cloud && clone && !remove) {
        if (pending) setReference(pending);
      } else {
        setReference("");
        refLabel("");
        allow(false);
      }
      stage("");
      set(next);
      message(
        remove
          ? "已删除服务端密钥，本机切回浏览器。"
          : "已保存，下一次朗读生效。",
      );
    } catch (e) {
      message(e instanceof Error ? e.message : "保存失败");
    } finally {
      lock(false);
    }
  }
  return (
    <section className="p-panel voice-design p-wide">
      <div className="p-title">
        <h2>朗读服务</h2>
        <small>{status?.configured ? "密钥已配置" : "默认使用浏览器"}</small>
      </div>
      <div className="tts-options">
        {[
          ["browser", "浏览器语音"],
          ["mimo", "MiMo API"],
          ["mimoToken", "MiMo Token Plan"],
        ].map(([provider, name]) => (
          <button
            key={provider}
            disabled={busy}
            aria-pressed={provider === config.provider}
            onClick={() => {
              stop();
              set({ ...config, provider });
              message("");
              secret("");
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {cloud && (
        <>
          <label>
            语音模型
            <select data-custom="native"
              aria-label="语音模型"
              value={config.model}
              onChange={(e) => {
                stop();
                message("");
                set({ ...config, model: e.target.value });
              }}
            >
              <option value={preset}>MiMo-V2.5-TTS · 预置音色</option>
              <option value={designID}>VoiceDesign · 文字设计</option>
              <option value={cloneID}>VoiceClone · 参考音频</option>
            </select>
          </label>
          <small>{config.model}</small>
          {config.model === preset && (
            <label>
              预置音色
              <select data-custom="native"
                aria-label="预置音色"
                value={config.voice}
                onChange={(e) => set({ ...config, voice: e.target.value })}
              >
                {[
                  "Mia",
                  "Chloe",
                  "Milo",
                  "Dean",
                  "mimo_default",
                  "冰糖",
                  "茉莉",
                  "苏打",
                  "白桦",
                ].map((v, i) => (
                  <option key={v} value={v}>
                    {v} · {i < 4 ? "英语" : i === 4 ? "集群默认" : "中文"}
                  </option>
                ))}
              </select>
            </label>
          )}
          {clone && (
            <>
              <label>
                参考音频 · WAV / MP3
                <input
                  type="file"
                  accept=".wav,.mp3"
                  disabled={busy}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    allow(false);
                    stage("");
                    refLabel("");
                    message("");
                    if (
                      !/\.(wav|mp3)$/i.test(f.name) ||
                      !f.size ||
                      f.size > 7500000
                    ) {
                      message("请选择不超过 7.5 MB 的 WAV 或 MP3");
                      return;
                    }
                    lock(true);
                    const reader = new FileReader();
                    reader.onload = () => {
                      stage(
                        "data:audio/" +
                          (/\.wav$/i.test(f.name) ? "wav" : "mpeg") +
                          ";base64," +
                          String(reader.result).split(",")[1],
                      );
                      refLabel(f.name);
                    };
                    reader.onerror = () => message("文件读取失败");
                    reader.onloadend = () => lock(false);
                    reader.readAsDataURL(f);
                  }}
                />
              </label>
              <small>
                {refName || "未加载参考音频"} ·
                仅保留在当前页面内存，每次朗读都会随请求发送给小米。刷新后须重新选择，否则回退浏览器。
              </small>
              <label className="tts-consent">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => allow(e.target.checked)}
                />
                我拥有该声音或已获授权，同意将样本用于合成。
              </label>
              <button
                onClick={() => {
                  stop();
                  setReference("");
                  stage("");
                  refLabel("");
                  allow(false);
                  message("参考音频已清除");
                }}
              >
                清除参考音频
              </button>
            </>
          )}
          <small>
            开启后，英文朗读文本和音色描述将由拾页后端转发给小米。每次播放可能收费，不保存音频，不计入文字
            AI 预算。失败时自动使用浏览器。
          </small>
          <label>
            API Key · 当前数据源共享
            <input
              autoComplete="new-password"
              type="password"
              value={key}
              onChange={(e) => secret(e.target.value)}
              placeholder={
                status?.configured
                  ? "已加密保存，留空保持原密钥"
                  : config.provider === "mimoToken"
                    ? "输入 tp- 或 ttp- 开头的 Token Plan Key"
                    : "输入 sk- 开头的普通 API Key"
              }
            />
          </label>
          {config.provider === "mimoToken" && (
            <small>
              Token Plan 走独立地址
              `https://token-plan-cn.xiaomimimo.com/v1`，与普通 API 的 Key
              不能混用。
            </small>
          )}
          {status && !status.ready && (
            <div className="tts-warn" role="alert">
              <b>后端还缺少 AI_SECRET，密钥暂时无法保存</b>
              <small>
                在部署环境执行 <code>wrangler secret put AI_SECRET</code>
                （至少 16 位随机字符），重新部署后再回来保存。这个值只用于加密第三方
                Key，不会发到浏览器。
              </small>
            </div>
          )}
          <div className="tts-options">
            <label>
              口音偏好
              <select data-custom="native"
                value={config.accent}
                onChange={(e) => set({ ...config, accent: e.target.value })}
              >
                <option value="en-GB">英式英语</option>
                <option value="en-US">美式英语</option>
              </select>
            </label>
            <label>
              情绪与语气
              <input
                list="speech-moods"
                maxLength={40}
                value={config.mood}
                onChange={(e) => set({ ...config, mood: e.target.value })}
              />
            </label>
          </div>
          <datalist id="speech-moods">
            {["温和自然", "沉稳清晰", "活泼愉快", "耐心鼓励"].map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
          {config.model === designID && (
            <>
              <label>
                音色描述
                <textarea
                  rows={3}
                  maxLength={500}
                  value={config.design}
                  onChange={(e) => set({ ...config, design: e.target.value })}
                />
              </label>
              <button onClick={() => set({ ...defaults, provider: "mimo" })}>
                恢复推荐音色
              </button>
            </>
          )}
        </>
      )}
      <small>
        朗读来源和音色偏好保存在本机。正常语速、慢速和音量沿用下方设置。
      </small>
      <button
        className="tts-save"
        disabled={busy || (cloud && status?.ready === false)}
        onClick={() => save()}
      >
        {cloud && status?.ready === false
          ? "配置 AI_SECRET 后才能保存"
          : "保存朗读设置"}
      </button>
      <label>
        试听内容
        <input
          maxLength={200}
          value={text}
          onChange={(e) => sample(e.target.value)}
        />
      </label>
      <div className="tts-options">
        <button
          disabled={busy || !text.trim()}
          onClick={() => {
            if (cloud && (key.trim() || !status?.configured)) {
              message("请先保存密钥再试听。");
              return;
            }
            if (cloud && clone && (pending || !consent || !hasReference())) {
              message("请先确认并保存参考音频设置");
              return;
            }
            message("正在准备语音…");
            speak(
              text,
              undefined,
              () => message("无法播放，请检查浏览器语音包。"),
              message,
              config,
            );
          }}
        >
          <Volume2 />
          试听
        </button>
        <button
          onClick={() => {
            stop();
            message("已停止");
          }}
        >
          <Square />
          停止
        </button>
      </div>
      <small role="status">{note}</small>
      {status?.configured && (
        <button
          disabled={busy}
          onClick={() => {
            if (confirm("删除当前数据源的 MiMo 密钥？关联设备将回退浏览器。"))
              void save(true);
          }}
        >
          删除已保存密钥
        </button>
      )}
    </section>
  );
}

