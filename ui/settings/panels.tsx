import { Cable, Copy, Volume2 } from "lucide-react";
type RangeKey = "rate" | "slow" | "volume" | "effect" | "pitch";
type AudioModel = Record<RangeKey, number> & {
  uri: string;
  warning: string;
  choices: [string, string][];
  right: boolean;
  wrong: boolean;
  fx: boolean;
  cards: boolean;
};
export type Panels = {
  connection: { online: boolean; version: string; url: string };
  audio: AudioModel;
  ai: { http: boolean; url: string };
  vault: {
    total: number;
    open: number;
    pending: number;
    rows: { title: string; note: string; action: string; canResume: boolean }[];
  };
};
export function Source({ m }: { m: Panels["connection"] }) {
  return (
    <section className="p-panel p-ticket">
      <div className="p-ticket-top">
        <div>
          <small>STUDY ATLAS　/　API</small>
          <h2>数据连接</h2>
        </div>
        <Cable size={46} />
      </div>
      <div className="p-body">
        {[
          ["API 地址", "copyURL", m.url],
          ["应用 Token", "copyToken", "sy1_ •••• •••• •••• ••••"],
        ].map(([name, a, v]) => (
          <div key={a} className="p-field">
            <label>{name}</label>
            <button className="p-text" aria-label={"复制 " + name} data-a={a}>
              <Copy size={16} />
              复制
            </button>
            <code>{v}</code>
          </div>
        ))}
        <div className="p-live">
          <span id="checkState" role="status">
            {m.online ? "已连接 · D1 " + m.version : "当前离线"}
          </span>
          <button data-a="test" className="p-text">
            测试连接
          </button>
        </div>
      </div>
      <div className="p-stub">
        <button data-a="switch">更换数据源</button>
        <button data-a="manage">管理连接 ↓</button>
      </div>
    </section>
  );
}
export function Voice({ m }: { m: AudioModel }) {
  const range = (k: RangeKey, label: string, min: number, max: number) => (
    <label>
      {label}
      <output>{m[k].toFixed(2)}</output>
      <input
        data-tune={k}
        type="range"
        min={min}
        max={max}
        step=".05"
        defaultValue={m[k]}
      />
    </label>
  );
  const check = (k: "fx" | "cards" | "right" | "wrong", label: string) => (
    <label>
      <input type="checkbox" data-auto={k} defaultChecked={m[k]} /> {label}
    </label>
  );
  return (
    <section className="p-panel studio6">
      <div className="p-title">
        <h2>语音与音效</h2>
        <small>仅此设备</small>
      </div>
      <label>
        浏览器英语音色（含回退）
        <select id="voice6" defaultValue={m.uri}>
          <option value="">自动选择 · 优先英音</option>
          {m.choices.map(([k, v], i) => (
            <option key={i} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <small id="warn6">{m.warning}</small>
      <div className="sliders6">
        {range("rate", "正常语速 ×", 0.5, 1.5)}
        {range("slow", "慢速 ×", 0.4, 1)}
        {range("volume", "朗读音量", 0, 1)}
        {range("effect", "音效音量", 0, 1)}
      </div>
      <div className="listen6">
        <input
          id="sample6"
          maxLength={400}
          placeholder="输入英文试听"
          defaultValue="This is my first day at school."
        />
        <div className="row">
          <button data-a="vxSample">
            <Volume2 size={14} />
            正常
          </button>
          <button data-a="vxSlow">慢速</button>
          <button data-a="vxWord">单词</button>
          <button data-a="vxStop">停止</button>
        </div>
        <small id="soundStatus" role="status" />
      </div>
      {check("fx", "学习音效")}
      {check("cards", "翻卡朗读")}
      <details>
        <summary>音调与作答后朗读</summary>
        {range("pitch", "音调", 0.65, 1.35)}
        {check("right", "答对后读单词")}
        {check("wrong", "答错后读正确单词")}
        <p>音标与字母录音保留原声。音调效果取决于设备。</p>
      </details>
    </section>
  );
}
export function Access({ m }: { m: Panels["ai"] }) {
  return (
    <section className="p-panel aiBox">
      <h2>AI 接入方式</h2>
      <div className="routePick" role="group" aria-label="AI 连接方式">
        <button data-a="route:plugin" aria-pressed={!m.http}>
          Cloudflare 插件
        </button>
        <button data-a="route:http" aria-pressed={m.http}>
          API 直连
        </button>
      </div>
      <p id="routeHelp">
        {m.http
          ? "使用独立密钥访问 " +
            m.url +
            "/api/ai。请把密钥存入客户端的凭证管理器。"
          : "使用已授权的 Cloudflare 应用访问 D1。无需生成 AI 密钥。"}
      </p>
      <div className="row">
        <button data-a="keys">管理 AI 密钥</button>
        <a
          href="/ai/study-atlas/references/api.md"
          target="_blank"
          rel="noopener"
        >
          API 文档 ↗
        </a>
      </div>
    </section>
  );
}
export function Vault({ m }: { m: Panels["vault"] }) {
  return (
    <div id="vault">
      <div className="p-local">
        <span>
          已缓存试卷　<strong>{m.total} 份</strong>
        </span>
        <button data-a="clean" className="p-text" disabled={!m.total}>
          清除缓存
        </button>
      </div>
      <div className="p-local">
        <span>
          作答草稿　<strong>{m.open} 份</strong>
        </span>
        <small>待提交 {m.pending} 份</small>
      </div>
      {m.rows.map((x) => (
        <div key={x.action} className="p-draft">
          <span>
            {x.title} <small>{x.note}</small>
          </span>
          <button className="p-text" data-a={x.action}>
            {x.canResume ? "继续作答 →" : "导出旧稿"}
          </button>
        </div>
      ))}
    </div>
  );
}
