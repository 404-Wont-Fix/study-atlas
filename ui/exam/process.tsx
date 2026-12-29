import { useState } from "react";
type Row = {
  i: number;
  seconds: number | null;
  acts: number;
  edits: number;
  flags: number;
  firstAnswer: number | null;
  revisions: number;
  scratchMs: number;
  mathMs: number;
};
declare function api(
  path: string,
): Promise<{ questions: Row[]; events: unknown[] }>;
export function Replay({ id }: { id: string }) {
  const [rows, set] = useState<Row[]>(),
    [status, message] = useState("");
  async function open() {
    message("读取中…");
    try {
      const r = await api("attempt-actions?id=" + encodeURIComponent(id));
      set(r.questions);
      message(
        !r.events.length
          ? "此卷没有动作记录，仅显示可用的计时。"
          : r.events.length === 800
            ? "已达到记录上限，后续操作可能未记录。"
            : "",
      );
    } catch {
      message("未能加载动作记录，试卷成绩不受影响。");
    }
  }
  return (
    <section className="card">
      <div className="split">
        <b>作答回放</b>
        {!rows && (
          <button type="button" disabled={status === "读取中…"} onClick={open}>
            查看逐题过程
          </button>
        )}
      </div>
      {status && <p role="status">{status}</p>}
      {rows && (
        <>
          <small>
            首答为从开考到首次选择或输入的有效秒数。改选仅统计单选替换和取消勾选。旧记录缺失项显示
            —。
          </small>
          <div style={{ maxHeight: 310, overflow: "auto" }}>
            {rows.map((q) => (
              <div key={q.i} className="change13">
                <b>
                  第 {q.i + 1} 题 ·{" "}
                  {q.seconds == null ? "未计时" : q.seconds + " 秒"}
                </b>
                <span>
                  首答 {q.firstAnswer == null ? "—" : q.firstAnswer + " s"}
                  　改选 {q.firstAnswer == null ? "—" : q.revisions}
                </span>
                <small>
                  编辑 {q.edits}　标记 {q.flags}　草稿{" "}
                  {Math.round(q.scratchMs / 1000)} s　数学板{" "}
                  {Math.round(q.mathMs / 1000)} s
                </small>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
