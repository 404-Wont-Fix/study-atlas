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
type Sample = {
  status: string;
  reason?: string;
  detail?: string;
  rows?: { kind: string; events: number }[];
  pace?: Pace[];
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
    </div>
  );
}
