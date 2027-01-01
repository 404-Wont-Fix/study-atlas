import { useState } from "react";
import "./process.css";
type Row = {
  i: number;
  seconds: number | null;
  acts: number;
  edits: number;
  flags: number;
  firstAnswer: number | null;
  firstAnswerAt?: number | null;
  revisions: number;
  scratchMs: number;
  mathMs: number;
  earned?: number;
};
declare function api(
  path: string,
): Promise<{ questions: Row[]; events: unknown[] }>;
const sec = (n: number) => Math.round(n);
function sum(rows: Row[], pick: (row: Row) => number) {
  return rows.reduce((total, row) => total + pick(row), 0);
}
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
  const total = rows ? sum(rows, (q) => q.seconds ?? 0) : 0;
  const toolTotal = rows
    ? Math.round(sum(rows, (q) => q.scratchMs + q.mathMs) / 1000)
    : 0;
  const average = rows && rows.length ? Math.round(total / rows.length) : 0;
  const slowest = rows?.reduce<Row | undefined>(
    (best, q) => (!best || (q.seconds ?? 0) > (best.seconds ?? 0) ? q : best),
    undefined,
  );
  const max = rows?.length
    ? Math.max(1, ...rows.map((q) => q.seconds ?? 0))
    : 1;
  const width = (value: number) =>
    Math.max(0, Math.min(100, (value / max) * 100)) + "%";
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
            首答为本题从开始到首次选择或输入的用时；改选只统计单选替换和取消勾选。旧记录缺失项显示
            —。
          </small>
          <div className="rpStats">
            <div>
              <small>总用时</small>
              <b>
                {sec(total)}
                <i>s</i>
              </b>
              <span>{rows.length} 题</span>
            </div>
            <div>
              <small>平均每题</small>
              <b>
                {average}
                <i>s</i>
              </b>
              <span>含检查与改选</span>
            </div>
            <div>
              <small>最长一题</small>
              <b>
                {sec(slowest?.seconds ?? 0)}
                <i>s</i>
              </b>
              <span>
                {slowest ? "第 " + (slowest.i + 1) + " 题" : "—"}
              </span>
            </div>
            <div>
              <small>工具时长</small>
              <b>
                {toolTotal}
                <i>s</i>
              </b>
              <span>草稿纸 + 数学键盘</span>
            </div>
          </div>
          <div
            className="rpChart"
            role="img"
            aria-label={
              "逐题用时条形图，共 " +
              rows.length +
              " 题，总用时 " +
              sec(total) +
              " 秒，工具时长 " +
              toolTotal +
              " 秒"
            }
          >
            {rows.map((q) => {
              const seconds = q.seconds ?? 0;
              const first = Math.min(seconds, q.firstAnswer ?? 0);
              const rest = Math.max(0, seconds - first);
              const scratch = sec(q.scratchMs / 1000);
              const math = sec(q.mathMs / 1000);
              const tool = Math.min(seconds, scratch + math);
              return (
                <div
                  className="rpRow"
                  key={q.i}
                  data-ok={q.earned === undefined ? undefined : q.earned > 0}
                >
                  <b className="rpNo">第 {q.i + 1} 题</b>
                  <div
                    className="rpTrack"
                    title={
                      "第 " +
                      (q.i + 1) +
                      " 题：共 " +
                      seconds +
                      " 秒，首答 " +
                      (q.firstAnswer == null ? "—" : q.firstAnswer) +
                      " 秒，草稿 " +
                      scratch +
                      " 秒，数学板 " +
                      math +
                      " 秒"
                    }
                  >
                    <span className="rpFirst" style={{ width: width(first) }} />
                    <span className="rpRest" style={{ width: width(rest) }} />
                    {tool > 0 && (
                      <span
                        className="rpTool"
                        style={{ width: width(tool) }}
                        aria-hidden="true"
                      />
                    )}
                    {seconds === 0 && <span className="rpBlank">未计时</span>}
                  </div>
                  <span className="rpSec">
                    {q.seconds == null ? "—" : sec(seconds)}
                    <i>s</i>
                  </span>
                  <span className="rpMeta">
                    首答{" "}
                    {q.firstAnswer == null ? "—" : q.firstAnswer + "s"} · 改选{" "}
                    {q.firstAnswer == null ? "—" : q.revisions}
                    <br />
                    草稿 {scratch}s · 数学板 {math}s · 编辑 {q.edits} · 标记{" "}
                    {q.flags}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="rpLegend">
            <span>
              <i className="rpDot rpDotFirst" />
              首答用时
            </span>
            <span>
              <i className="rpDot rpDotRest" />
              检查与改选
            </span>
            <span>
              <i className="rpDot rpDotTool" />
              工具计时
            </span>
          </div>
          <details className="rpRaw">
            <summary>逐题明细</summary>
            <div>
              {rows.map((q) => (
                <div key={q.i}>
                  <b>第 {q.i + 1} 题</b>
                  <span>
                    {q.seconds == null ? "未计时" : q.seconds + " 秒"} · 首答{" "}
                    {q.firstAnswer == null ? "—" : q.firstAnswer + " s"} · 改选{" "}
                    {q.firstAnswer == null ? "—" : q.revisions}
                  </span>
                  <small>
                    编辑 {q.edits} · 标记 {q.flags} · 草稿{" "}
                    {sec(q.scratchMs / 1000)} s · 数学板{" "}
                    {sec(q.mathMs / 1000)} s
                  </small>
                </div>
              ))}
            </div>
          </details>
        </>
      )}
    </section>
  );
}
