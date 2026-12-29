import { useSyncExternalStore } from "react";
import { createStore } from "zustand/vanilla";
type Sample = {
  status: string;
  rows?: { kind: string; events: number }[];
  pace?: {
    s: string;
    type: string;
    status: string;
    good: number;
    n: number;
    seconds: number;
  }[];
};
const cloud = createStore<Sample | null>(() => null);
export const setSample = (v: Sample | null) => cloud.setState(v, true);
export function SamplePanel() {
  const r = useSyncExternalStore(cloud.subscribe, cloud.getState);
  if (!r) return <p role="status">正在读取云端采样…</p>;
  if (r.status !== "sampled")
    return (
      <p>
        {r.status === "disabled"
          ? "统计读取已关闭"
          : r.status === "unconfigured"
            ? "统计读取尚未配置"
            : "本次未能加载云端数据"}{" "}
        · D1 成绩不受影响 <button data-a="ixRefresh">重试</button>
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
        {r.pace?.map((x, i) => (
          <p key={i}>
            {x.s} · {x.type} · {x.status}　{x.good}/{x.n}　{x.seconds} 秒
          </p>
        ))}
      </details>
    </div>
  );
}
