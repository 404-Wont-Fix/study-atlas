import { useSyncExternalStore } from "react";
import { createStore } from "zustand/vanilla";
type Pace = {
  s: string;
  type: string;
  status: string;
  good: number;
  n: number;
  seconds: number;
  pts?: number;
  possible?: number;
  guessed?: number;
  unknown?: number;
};
type Ability = {
  a: string;
  n: number;
  ok: number;
  solo: number;
  seconds: number;
  retry: number;
  helped: number;
  guessed: number;
};
type Exam = {
  s: string;
  papers: number;
  score: number;
  total: number;
  questions: number;
  doubts: number;
  seconds: number;
};
type Ai = { task: string; outcome: string; n: number; ms: number };
type Game = {
  game: string;
  n: number;
  ok: number;
  assisted: number;
  seconds: number;
};
type Action = {
  s: string;
  type: string;
  n: number;
  actions: number;
  edits: number;
  flags: number;
  jumps: number;
  scratch: number;
  scratchMs: number;
  math: number;
  mathMs: number;
};
type Sample = {
  status: string;
  reason?: string;
  detail?: string;
  version?: string;
  rows?: { kind: string; events: number }[];
  pace?: Pace[];
  abilities?: Ability[];
  exams?: Exam[];
  ai?: Ai[];
  games?: Game[];
  actions?: Action[];
};
const typeNames: Record<string, string> = {
  single: "单选",
  multi: "多选",
  fill: "填空",
  tf: "判断",
  judge: "判断",
};
const statusNames: Record<string, string> = {
  guessed: "蒙猜",
  unknown: "不会",
  unmarked: "未标记",
};
const subjectNames: Record<string, string> = {
  math: "数学",
  physics: "物理",
  chemistry: "化学",
  biology: "生物",
  english: "英语",
  chinese: "语文",
};
const abilityNames: Record<string, string> = {
  meaning_en_zh: "英选中",
  meaning_zh_en: "中选英",
  context: "句中词义",
  audio_meaning: "听音选义",
  audio_word: "听音选词",
  spelling: "字母补全",
  recall: "独立回忆",
  dictation: "听写",
  phonics: "自然拼读",
};
const gameNames: Record<string, string> = {
  chunk: "词块补全",
  parts: "单词拼图",
  letters: "字母拼图",
  pairs: "中英配对",
  sentence: "句子排序",
  choice: "近形辨析",
};
const taskNames: Record<string, string> = {
  example: "例句校验",
  context: "语境改写",
  translation: "翻译评分",
};
const outcomeNames: Record<string, string> = {
  ok: "成功",
  cached: "命中缓存",
  degraded: "降级兜底",
};
const rateText = (good: number, n: number) =>
  n ? Math.round((good / n) * 100) + "%" : "—";
const paceName = (x: Pace) =>
  [
    subjectNames[x.s] || x.s || "未知学科",
    typeNames[x.type] || x.type,
    statusNames[x.status] || x.status,
  ].join(" · ");
const paceText = (x: Pace) => {
  const avg = x.n ? Math.round(x.seconds / x.n) : 0;
  const parts = [`正确 ${x.good}/${x.n}`];
  if (x.possible) parts.push(`得分 ${x.pts || 0}/${x.possible}`);
  if (avg) parts.push(`均 ${avg} 秒`);
  if (x.guessed) parts.push(`蒙猜 ${x.guessed}`);
  if (x.unknown) parts.push(`不会 ${x.unknown}`);
  return parts.join("　");
};
const paceTotal = (pace: Pace[]) => {
  const n = pace.reduce((s, x) => s + x.n, 0);
  if (!n) return null;
  const seconds = pace.reduce((s, x) => s + x.seconds, 0);
  const pts = pace.reduce((s, x) => s + (x.pts || 0), 0);
  const possible = pace.reduce((s, x) => s + (x.possible || 0), 0);
  const parts = [`合计 ${n} 题`, `均 ${Math.round(seconds / n)} 秒`];
  if (possible) parts.push(`得分 ${pts}/${possible}`);
  return parts.join("　");
};
const cloud = createStore<Sample | null>(() => null);
export const setSample = (v: Sample | null) => cloud.setState(v, true);
const failText = (r: Sample) =>
  r.status === "disabled"
    ? "统计读取已关闭"
    : r.status === "unconfigured"
      ? "统计读取尚未配置"
      : r.status === "offline"
        ? "无法连接统计接口"
        : "本次未能加载云端数据" +
          (r.reason === "timeout"
            ? "（云端查询超时）"
            : r.reason === "denied"
              ? "（云端查询被拒绝）"
              : r.reason === "http"
                ? "（统计接口异常）"
                : "");
export function SamplePanel() {
  const r = useSyncExternalStore(cloud.subscribe, cloud.getState);
  if (!r) return <p role="status">正在读取云端采样…</p>;
  if (r.status !== "sampled")
    return (
      <p>
        {failText(r)}
        {r.detail ? <small>　{r.detail}</small> : null} · D1 成绩不受影响{" "}
        <button data-a="ixRefresh">重试</button>
      </p>
    );
  const names: Record<string, string> = {
    exam: "交卷",
    word: "词汇",
    game: "趣味训练",
    study: "学习",
    ai: "AI 调用",
  };
  return (
    <div>
      {r.rows?.map((row, i) => (
        <div className="split" key={i}>
          <span>{names[row.kind] || row.kind}</span>
          <b>{row.events}</b>
        </div>
      ))}
      <details>
        <summary>按学科与题型展开</summary>
        {paceTotal(r.pace || []) ? <p>{paceTotal(r.pace || [])}</p> : null}
        {r.pace?.map((x, i) => (
          <p key={i}>
            {paceName(x)}　{paceText(x)}
          </p>
        ))}
      </details>
      {r.abilities?.length ? (
        <details>
          <summary>九能力表现</summary>
          {r.abilities.map((x, i) => (
            <p key={i}>
              {abilityNames[x.a] || x.a}　正确 {x.ok}/{x.n}（
              {rateText(x.ok, x.n)}）
              {x.n ? `　均 ${Math.round(x.seconds / x.n)} 秒` : ""}
              {x.helped ? `　提示 ${x.helped}` : ""}
              {x.guessed ? `　蒙猜 ${x.guessed}` : ""}
            </p>
          ))}
        </details>
      ) : null}
      {r.games?.length ? (
        <details>
          <summary>趣味训练分项</summary>
          {r.games.map((x, i) => (
            <p key={i}>
              {gameNames[x.game] || x.game}　正确 {x.ok}/{x.n}（
              {rateText(x.ok, x.n)}）
              {x.n ? `　均 ${Math.round(x.seconds / x.n)} 秒` : ""}
              {x.assisted ? `　借助提示 ${x.assisted}` : ""}
            </p>
          ))}
        </details>
      ) : null}
      {r.exams?.length ? (
        <details>
          <summary>交卷概况</summary>
          {r.exams.map((x, i) => (
            <p key={i}>
              {subjectNames[x.s] || x.s || "未知学科"}　{x.papers} 份　得分率{" "}
              {rateText(x.score, x.total)}
              {x.papers
                ? `　均 ${Math.round(x.score / x.papers)}/${Math.round(x.total / x.papers)} 分`
                : ""}
              {x.questions
                ? `　均题量 ${Math.round(x.questions / Math.max(1, x.papers))}`
                : ""}
              {x.doubts ? `　存疑 ${x.doubts}` : ""}
            </p>
          ))}
        </details>
      ) : null}
      {r.ai?.length ? (
        <details>
          <summary>AI 调用</summary>
          {r.ai.map((x, i) => (
            <p key={i}>
              {taskNames[x.task] || x.task} ·{" "}
              {outcomeNames[x.outcome] || x.outcome}　{x.n} 次
              {x.n ? `　均 ${Math.round(x.ms / x.n)} ms` : ""}
            </p>
          ))}
        </details>
      ) : null}
      {r.actions?.length ? (
        <details>
          <summary>作答动作</summary>
          {r.actions.map((x, i) => (
            <p key={i}>
              {subjectNames[x.s] || x.s || "未知学科"} ·{" "}
              {typeNames[x.type] || x.type}　动作 {x.actions} 次（编辑 {x.edits}
              {x.flags ? `　标记 ${x.flags}` : ""}
              {x.jumps ? `　跳题 ${x.jumps}` : ""}）
              {x.scratch
                ? `　草稿 ${x.scratch} 次 ${Math.round(x.scratchMs / Math.max(1, x.n))} 秒/题`
                : ""}
              {x.math
                ? `　键盘 ${x.math} 次 ${Math.round(x.mathMs / Math.max(1, x.n))} 秒/题`
                : ""}
            </p>
          ))}
        </details>
      ) : null}
      {r.version ? <p aria-hidden="true">采样版本 v{r.version}</p> : null}
    </div>
  );
}

export function Process({ scope }: { scope: string }) {
  const sample = useSyncExternalStore(cloud.subscribe, cloud.getState);
  const rows = sample?.actions?.filter((x) => !scope || x.s === scope) || [];
  const metrics = [
    ["edits", "编辑"],
    ["flags", "标记"],
    ["jumps", "跳题"],
    ["scratch", "草稿纸"],
    ["math", "数学板"],
  ] as const;
  const counts = metrics.map(([key]) =>
    rows.reduce((n, x) => n + (x[key] || 0), 0),
  );
  return (
    <section>
      <div className="quillRow">
        <h2>作答过程</h2>
        <small>云端抽样 · 次</small>
      </div>
      {rows.length ? (
        <>
          {" "}
          {metrics.map(([key, name], i) => (
            <div key={key} className="meter13">
              <span>{name}</span>
              <progress max={Math.max(...counts, 1)} value={counts[i]} />
              <b>{counts[i]}</b>
            </div>
          ))}
          <small>
            同题可有多次操作，次数不表示做错。选中学科后仅展示该学科样本。
          </small>
        </>
      ) : (
        <p>{sample ? "当前范围没有可用动作样本。" : "正在读取动作记录…"}</p>
      )}
    </section>
  );
}
