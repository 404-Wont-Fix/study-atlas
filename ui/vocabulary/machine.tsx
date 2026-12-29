import type { Puzzle } from "../games/model";
import type { CSSProperties } from "react";
export type Typing = {
  word: string;
  meaning: string;
  listen: boolean;
  blocked: boolean;
  locked: boolean;
  ok: boolean;
  mask?: number[];
  bad: number[];
  typed: Record<number, string>;
  text: string;
};
const spool = (
  <div className="twWheel">
    <div>
      {Array.from({ length: 6 }, (_, i) => (
        <i key={i} style={{ "--turn": 60 * i + "deg" } as CSSProperties} />
      ))}
    </div>
  </div>
);
const fan = (
  <svg className="twFan" aria-hidden="true" viewBox="0 0 400 108">
    <path
      d="M8 0Q30 108 200 104T392 0"
      fill="#121718"
      stroke="#b79358"
      strokeWidth="6"
    />
    {Array.from({ length: 61 }, (_, i) => {
      const path =
        "M" +
        (22 + i * 5.94) +
        " " +
        (93 - Math.pow(Math.abs(30 - i) / 30, 2.8) * 80) +
        " L" +
        (165 + i * 1.16) +
        " 0";
      return (
        <g key={i}>
          <path d={path} stroke="#715039" strokeWidth="4" />
          <path d={path} stroke="#efcc94" strokeWidth="1.5" />
        </g>
      );
    })}
  </svg>
);
export function Machine({ m, puzzle: q }: { m: Typing; puzzle?: Puzzle }) {
  const left =
    q?.tiles
      .filter((_, i) => !q.used.includes(i))
      .map((c) => c.toLowerCase()) || [];
  const copies = (c: string) => left.filter((x) => x === c).length;
  const disabled = m.locked || m.blocked;
  const attrs = {
    inputMode: "none",
    autoComplete: "off",
    autoCorrect: "off",
    autoCapitalize: "off",
    spellCheck: false,
    disabled,
  } as const;
  const count = m.mask
    ? Object.values(m.typed).filter(Boolean).length
    : m.text.length;
  const cap = (c: string, label = c, cls = "") => (
    <button
      key={c}
      type="button"
      data-cap={c}
      data-sort={q && c !== "enter" ? c : undefined}
      data-lab={q && c === "enter" ? "check" : undefined}
      data-a={q ? undefined : c === "enter" ? "fxCheck" : "nxKey:" + c}
      className={"twKey " + cls}
      disabled={
        disabled ||
        (!!q &&
          (c === "enter" ? !!left.length : c === "back" ? !count : !copies(c)))
      }
    >
      {label}
      {q && copies(c) > 1 && <small>×{copies(c)}</small>}
    </button>
  );
  return (
    <div className="machine10" style={q ? { display: "contents" } : undefined}>
      <div className="twStage">
        <div className="twStill" aria-hidden="true">
          <div className="twMail">
            <i>08</i>
            <b>PAR AVION</b>
            <em>To my dear friend,</em>
          </div>
          <div className="twPen" />
          <div className="twCoffee" />
          <div className="twLedger">
            NOTES
            <br />✧
          </div>
        </div>
        <div className="twMachine" style={{ "--feed": count } as CSSProperties}>
          <div className="twPlaten">
            <i />
            <i />
          </div>
          <div className="twSheet">
            {q ? (
              <>
                <div className="twCue">{q.meaning}</div>
                <div className="twRack">
                  {q.result ? (
                    <b className="twProof">{q.word}</b>
                  ) : (
                    q.tiles.map((c, i) => (
                      <button
                        key={i}
                        data-lab={"tile:" + i}
                        data-drag="1"
                        disabled={q.used.includes(i)}
                      >
                        {c}
                      </button>
                    ))
                  )}
                </div>
                <div className="slots twSlots">
                  {q.tiles.map((_, i) =>
                    i < q.used.length ? (
                      <button
                        data-lab={"remove:" + i}
                        key={i}
                        data-drag="1"
                        disabled={!!q.result}
                        className={
                          q.result && q.tiles[q.used[i]] !== q.target[i]
                            ? "twError"
                            : ""
                        }
                      >
                        {q.tiles[q.used[i]]}
                      </button>
                    ) : (
                      <i key={i} />
                    ),
                  )}
                </div>
              </>
            ) : (
              <>
                {!m.locked && (
                  <button type="button" className="twNative">
                    系统键盘
                  </button>
                )}
                <div className="twSlug">
                  拾页通信社　/　
                  {m.listen ? "听写" : m.mask ? "补全缺字" : "独立默写"}
                </div>
                <div className="twCue">
                  {m.listen ? (
                    <>
                      <button data-a="fxListen">▶　听单词</button>
                      <button data-a="fxSlow">慢放</button>
                      <small id="soundStatus" role="status" />
                    </>
                  ) : (
                    m.meaning
                  )}
                </div>
                {m.mask ? (
                  <div className="twGaps">
                    {[...m.word].map((c, j) =>
                      m.mask?.includes(j) ? (
                        <input
                          key={j}
                          className={
                            "gapLetter " + (m.bad.includes(j) ? "miss4" : "")
                          }
                          aria-label={"第 " + (j + 1) + " 个字母"}
                          data-pos={j}
                          maxLength={1}
                          defaultValue={m.typed[j] || ""}
                          {...attrs}
                        />
                      ) : (
                        <span key={j}>{c}</span>
                      ),
                    )}
                  </div>
                ) : (
                  <input
                    id="transcript"
                    maxLength={64}
                    placeholder="写下英文单词"
                    aria-label="英文答案"
                    defaultValue={m.text}
                    {...attrs}
                  />
                )}
              </>
            )}
            {m.locked && (
              <strong className={"twSeal " + (m.ok ? "pass" : "")}>
                {m.ok ? "校样通过" : "待订正"}
              </strong>
            )}
          </div>
          <div className="twRuler">
            <span
              className="feed10"
              style={
                {
                  "--position": Math.min(97, 3 + count * 5) + "%",
                } as CSSProperties
              }
            />
            <button
              type="button"
              className="twLever"
              aria-label="扳动回车杆交卷"
              title="扳动回车杆交卷"
              disabled={disabled || (!!q && !!left.length)}
            >
              <span>↵</span>
            </button>
            <i />
            <i />
            <b />
          </div>
          <div className="twCase">
            <div className="twCover">
              {spool}
              {fan}
              {spool}
              <div className="twRibbon" />
              <div className="twHammer" />
              <div className="twFork" />
              <span className="twMark">
                拾 页　<i>Scriptor</i>　Nº 10
              </span>
            </div>
            <div className="twWell">
              {["qwertyuiop", "asdfghjkl", "zxcvbnm"].map((row) => (
                <div key={row}>{[...row].map((c) => cap(c))}</div>
              ))}
              <div>
                {cap("back", "⌫　退格", "twWide")}
                {q ? (
                  <span className="twSpace">✦</span>
                ) : (
                  <>
                    {" "}
                    {cap(" ", "空 格", "twSpace")}
                    {cap("'", "’")}
                    {cap("-")}
                  </>
                )}{" "}
                {cap("enter", "回车 ↵", "twReturn twWide")}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
