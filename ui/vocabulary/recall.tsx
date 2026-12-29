import { Volume2 } from "lucide-react";
export type RecallModel = {
  kind: "recall";
  total: number;
  correct: number;
  errors: number;
  pending: number;
  current?: {
    phase: string;
    word: string;
    meaning: string;
    example: string;
    extras: string;
    translation: string;
    stages: string[];
    level: number;
    streak: number;
    mask: number[];
    typed: string[];
    blind: boolean;
    guess: boolean;
    help: boolean;
    message: string;
    wrong: string;
  };
};
export function Recall(m: RecallModel) {
  const x = m.current;
  if (!x)
    return (
      <section className="card roundDone">
        <h2>这一轮完成了</h2>
        <p>
          练习 {m.total} 次 · 独立答对 {m.correct} 次 · 错误 {m.errors} 次
        </p>
        <p>看卡后补全只算练习。未到期的词会在之后的轮次出现。</p>
        <button className="primary" data-a="wcSync">
          {m.pending ? "保存并返回词簿" : "已保存 · 返回词簿"}
        </button>
      </section>
    );
  const ok = x.phase === "ok",
    show = x.phase === "meaning";
  return (
    <div className="recall">
      <div className="split">
        <small>
          {x.help ? "已提示 · 不计独立正确" : x.blind ? "穿插复测" : "看卡练习"}
        </small>
        <button data-a="wcPause">暂停并保存</button>
      </div>
      <div className="wordGrid">
        <section className="wordTicket">
          <div className="split">
            <b>{x.stages[x.level]}</b>
            <small>本轮第 {m.total + (ok ? 0 : 1)} 次</small>
          </div>
          <div className="wordBody">
            {x.phase === "test" ? (
              <>
                <p className="gloss">{x.meaning}</p>
                <div className="letters">
                  {[...x.word].map((c, i) =>
                    x.mask.includes(i) ? (
                      <input
                        key={i}
                        className="gapLetter"
                        aria-label={"第 " + (i + 1) + " 个字母"}
                        defaultValue={x.typed?.[i]}
                        data-pos={i}
                        lang="en"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        maxLength={1}
                      />
                    ) : (
                      <span key={i}>{c}</span>
                    ),
                  )}
                </div>
                <div className="row">
                  <button data-a="wcSkip">想不起来</button>
                  {x.blind && (
                    <button
                      data-a="wcGuess"
                      className={x.guess ? "active" : ""}
                    >
                      猜的
                    </button>
                  )}
                  <button data-a="wcCheck" className="primary">
                    核对 ↵
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="wordFace">
                  {x.word}
                  <button
                    data-a="wcVoice"
                    className="voice"
                    aria-label="朗读单词"
                  >
                    <Volume2 />
                  </button>
                </div>
                <small>{x.extras}</small>
                {(show || ok) && (
                  <>
                    <p className="gloss">{x.meaning}</p>
                    <p>{x.example}</p>
                    <small>{x.translation}</small>
                  </>
                )}
                {ok ? (
                  <p>{x.message}</p>
                ) : (
                  x.wrong && (
                    <p className="wrong">
                      上次填写「{x.wrong}」 · 再看一遍拼写
                    </p>
                  )
                )}
                <button data-a="wcNext" className="primary">
                  {ok ? "下一步 →" : show ? "记好了，开始补全" : "翻看中文"}
                </button>
              </>
            )}
          </div>
          <div className="quick">
            {[0, 1, 2, 3, 5].map((k, j) => (
              <button key={k} data-a={"libLookup:" + k} className="link">
                {["字母", "音标", "拆音", "朗读", "跟读"][j]}
              </button>
            ))}
          </div>
        </section>
        <aside className="ladder">
          <small>挖空进度</small>
          {x.stages.map((t, i) => (
            <div key={i} className={i === x.level ? "on" : ""}>
              {i + 1}　{t}
              {i === x.level && i < 4 && "　" + x.streak + " / 2"}
            </div>
          ))}
          <p>每级独立连对两次晋级。看卡后练习不计入连对。错题会重新出现。</p>
          <small>
            本轮独立正确 {m.correct} 次 · {m.pending} 条待同步
          </small>
        </aside>
      </div>
    </div>
  );
}
