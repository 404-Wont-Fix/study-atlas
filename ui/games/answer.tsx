import type { Puzzle } from "./model";
export function Answer({ q, last }: { q: Puzzle; last: boolean }) {
  const done = q.result;
  if (!done)
    return (
      <div className="deckActions">
        <button data-lab="hint">提示</button>
        <button data-lab="skip">记不得了</button>
        {q.target.length > 1 && !q.left && (
          <>
            <button data-lab="undo" disabled={!q.used.length}>
              撤回
            </button>
            <button
              data-lab="check"
              className="solid"
              disabled={q.used.length !== q.tiles.length}
            >
              {q.g === "parts" ? "点亮花窗" : "确认"}
            </button>
          </>
        )}
      </div>
    );
  const solution =
    q.explain ||
    (q.left
      ? (q.target as unknown as string[][])
          .map((row) => row.join(" · "))
          .join("，")
      : q.word + "　" + q.meaning);
  const picked = q.tiles[q.used[0]];
  return (
    <>
      <div role="status" className={done.ok ? "right" : "wrong"}>
        <b>
          {done.ok
            ? q.help
              ? "借助提示完成"
              : "✓　独立答对！"
            : "再看一眼正确答案"}
        </b>
        　{solution}
        {!done.ok && q.g === "choice" && picked && (
          <div className="compare7">
            误选　{picked}　→　
            {Array.from(q.word, (c, i) =>
              picked[i] === c ? c : <mark key={i}>{c}</mark>,
            )}
          </div>
        )}
      </div>
      <div className="deckActions">
        <button className="solid" data-lab="next">
          {q.synced ? (last ? "查看结算" : "下一题 →") : "保存并继续"}
        </button>
        {!q.left && q.g !== "court" && (
          <>
            <button data-lab="listen">听读</button>
            {q.exampleText && <button data-lab="wordExample">词库例句</button>}
            <button data-lab="example">
              {q.aiRetry
                ? "重新生成 · 计费"
                : q.example
                  ? "查看例句"
                  : "AI 例句"}
            </button>
            <button data-lab="verify">收录例句</button>
          </>
        )}
      </div>
    </>
  );
}
