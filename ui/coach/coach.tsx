import { useState, useRef } from "react";
import { Sparkles } from "lucide-react";
import "./coach.css";
type Request =
  | { task: "report"; input: { title: string; facts: string[] } }
  | { task: "context" | "hint"; input: { word: string; meaning: string } }
  | { task: "translation"; input: { text: string } };
type Reply = {
  cached?: boolean;
  reason?: string;
  usage?: { cost?: number; currency?: string; neurons?: number };
  result?: {
    hint?: string;
    summary?: string;
    actions?: string[];
    sentence?: string;
    translation?: string;
  };
};
declare function api(path: string, data: unknown): Promise<Reply>;
const reasons: Record<string, string> = {
  disabled: "智能学习未启用，可在设置中开启。",
  budget_app: "今日内置额度不足。",
  budget_provider: "服务商预算不足。",
  price_unknown: "服务商价格未配置。",
  duplicate_pending: "相同请求正在处理中。",
  invalid_output: "返回格式未通过校验。",
};
export function Coach(props: { label: string; request: Request }) {
  return <Prompt key={JSON.stringify(props.request)} {...props} />;
}
function Prompt({ label, request }: { label: string; request: Request }) {
  const [reply, set] = useState<Reply>(),
    [busy, wait] = useState(false);
  const [open, toggle] = useState(false);
  const pending = useRef(false);
  async function run() {
    if (pending.current) return;
    pending.current = true;
    wait(true);
    try {
      set(
        await api("ai-service/task", {
          ...request,
          requestId: crypto.randomUUID(),
        }),
      );
    } catch {
      set({ reason: "network" });
    } finally {
      pending.current = false;
      wait(false);
    }
  }
  const r = reply?.result,
    u = reply?.usage;
  return (
    <div className="atlasCoach">
      <button type="button" aria-expanded={open} onClick={() => toggle(!open)}>
        <Sparkles size={15} /> {label}
      </button>
      <div hidden={!open}>
        {!r && (
          <>
            <p>将发送下列内容给当前模型，可能消耗额度。不会改动成绩。</p>
            <ul>
              {("facts" in request.input
                ? request.input.facts
                : Object.values(request.input)
              ).map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
            <button type="button" onClick={run} disabled={busy}>
              {busy ? "正在生成…" : reply ? "重新请求 · 可能计费" : "生成建议"}
            </button>
          </>
        )}
        <div role="status">
          {r ? (
            <>
              <p>{r.summary || r.sentence || r.hint}</p>
              {r.translation && <p>{r.translation}</p>}
              <ol>
                {r.actions?.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ol>
            </>
          ) : (
            reply && (
              <p>
                {reasons[reply.reason || ""] ||
                  "未取得有效回复，请检查模型或网络。已发出的请求可能计费。"}
              </p>
            )
          )}
          {reply && (
            <small>
              {reply.cached
                ? "复用缓存"
                : u?.neurons != null
                  ? u.neurons + " Neurons"
                  : u?.cost != null
                    ? u.cost + " " + u.currency
                    : "用量以设置中的记录为准"}
            </small>
          )}
        </div>
      </div>
    </div>
  );
}
export const review = (title: string, facts: string[]): Request => ({
  task: "report",
  input: {
    title: title.slice(0, 80),
    facts: facts
      .filter(Boolean)
      .slice(0, 12)
      .map((x) => x.slice(0, 160)),
  },
});
