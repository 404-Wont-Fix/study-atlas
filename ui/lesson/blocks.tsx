import { useEffect, useMemo, useState } from "react";
import { Undo2, Volume2 } from "lucide-react";
import { shuffle, type Word } from "./course";
import type { Props } from "./tasks";
import { speak } from "./audio";
import { Art } from "./Figure";

type Activity = {
  kind: "letters" | "phrase" | "sentence" | "reply" | "choice" | "cloze";
  prompt: string;
  pool: string[];
  keys: string[][];
  read: string;
};
function strings(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.length <= 32 &&
    value.every((t) => typeof t === "string" && t.trim() && t.length <= 180)
  );
}
function possible(pool: string[], key: string[]) {
  const left = [...pool];
  for (const part of key) {
    const i = left.indexOf(part);
    if (i === -1) return false;
    left.splice(i, 1);
  }
  return true;
}

// Only the verified row provided by study/plan may define a translation or reply.
export function activity(w: Word): Activity | undefined {
  const c = w.verifiedContext;
  if (!c?.id || !c.sentence || !c.options || !c.kind) return;
  const { kind } = c;
  if (
    kind !== "phrase" &&
    kind !== "sentence" &&
    kind !== "reply" &&
    kind !== "choice" &&
    kind !== "cloze"
  )
    return;
  try {
    const pool: unknown = JSON.parse(c.options);
    if (!strings(pool) || pool.length < 2) return;
    const single = kind === "reply" || kind === "choice" || kind === "cloze";
    if (single && new Set(pool).size !== pool.length) return;
    const keys: unknown =
      kind === "choice" ? [] : JSON.parse(c.answer_key || "");
    if (
      !Array.isArray(keys) ||
      keys.length > 10 ||
      !keys.every(
        (key) =>
          strings(key) && possible(pool, key) && (!single || key.length === 1),
      )
    )
      return;
    if (kind !== "choice" && !keys.length) return;
    let prompt = c.sentence;
    if (kind === "sentence") {
      if (!c.translation) return;
      prompt = c.translation;
    }
    if (kind === "cloze") {
      const at = c.sentence.toLowerCase().indexOf(w.word.toLowerCase());
      if (
        at < 0 ||
        at !== c.sentence.toLowerCase().lastIndexOf(w.word.toLowerCase()) ||
        keys.length !== 1 ||
        keys[0][0].toLowerCase() !== w.word.toLowerCase() ||
        !c.translation
      )
        return;
      prompt =
        c.sentence.slice(0, at) +
        " ____ " +
        c.sentence.slice(at + w.word.length);
    }
    return { kind, prompt, pool, keys, read: c.sentence };
  } catch {
    return;
  }
}
function randomize(a: Activity) {
  const arr = shuffle(a.pool);
  if (a.kind === "letters" && arr.join("") === a.read) arr.push(arr.shift()!);
  return arr;
}
export function Blocks({ step, words, art, snapshot, submit, locked }: Props) {
  const word = words.find((w) => w.id === step.id)!;
  const a = useMemo<Activity>(
    () =>
      step.mode === "rebuild"
        ? {
            kind: "letters",
            prompt: word.meaning,
            pool: [...word.word],
            keys: [[...word.word]],
            read: word.word,
          }
        : activity(word)!,
    [step, word],
  );
  const single = ["reply", "choice", "cloze"].includes(a.kind);
  const [order] = useState(() => step.draft?.order ?? randomize(a));
  const [selected, set] = useState(step.draft?.chosen ?? []);
  useEffect(() => snapshot({ chosen: selected, order }), [selected, order]);
  const remove = (i: number) => set(selected.filter((_, j) => j !== i));
  const answer = selected.map((i) => order[i]);
  const free = a.kind === "choice";
  const joiner = ["letters", "phrase"].includes(a.kind) ? "" : " ";
  const mayRead = locked || !["sentence", "cloze", "letters"].includes(a.kind);
  const check = () => {
    if (!selected.length || locked) return;
    if (a.kind === "reply" || free) speak(answer[0]);
    const correct = a.keys.some(
      (key) =>
        key.length === answer.length && key.every((x, i) => answer[i] === x),
    );
    submit(
      answer.join(joiner),
      free || correct,
      false,
      free ? "" : a.keys[0].join(joiner),
    );
  };
  return (
    <div className="lx-q lx-blocks">
      <div className="lx-prompt-card">
        {a.kind === "letters" && art[word.word.toLowerCase()] && (
          <div className="lx-pic-circle">
            <Art asset={word.word.toLowerCase()} art={art} />
          </div>
        )}
        {(a.kind === "reply" || free) && (
          <div className="lx-line">
            <Art asset="cat" art={art} />
            <div>{a.prompt}</div>
          </div>
        )}
        {a.kind !== "reply" && !free && <h2>{a.prompt}</h2>}
        {a.kind === "cloze" && <p>{word.verifiedContext?.translation}</p>}
        {mayRead && (
          <button className="lx-outline" onClick={() => speak(a.read)}>
            <Volume2 />
            朗读
          </button>
        )}
        {(a.kind === "reply" || free) && (
          <div className="lx-line">
            <div>{answer[0] || "…"}</div>
            <Art asset="guest" art={art} />
          </div>
        )}
      </div>
      <div className="lx-answer" inert={locked}>
        {!single && (
          <>
            <div className="lx-row lx-between">
              <b>你的答案</b>
              <button
                disabled={!selected.length}
                onClick={() => remove(selected.length - 1)}
              >
                <Undo2 /> 撤销
              </button>
            </div>
            <div className="lx-row lx-built">
              {selected.map((id, i) => (
                <button key={id} onClick={() => remove(i)}>
                  {order[id]}
                </button>
              ))}
              {a.kind === "letters" &&
                Array.from({
                  length: Math.max(0, a.keys[0].length - selected.length),
                }).map((_, i) => (
                  <span className="lx-slot-empty" key={"empty" + i} />
                ))}
            </div>
          </>
        )}
        {!single && a.kind !== "letters" && (
          <div className="lx-row lx-pool-head">
            <b>可用词块</b>
          </div>
        )}
        <div className={single ? "lx-stack" : "lx-row lx-pool"}>
          {order.map((t, i) => (
            <button
              key={i}
              disabled={!single && selected.includes(i)}
              aria-pressed={selected.includes(i)}
              onClick={() =>
                set(single ? (selected[0] === i ? [] : [i]) : [...selected, i])
              }
            >
              {t}
            </button>
          ))}
        </div>
        {!locked && (
          <button
            className="lx-go"
            disabled={
              !selected.length ||
              (a.kind === "letters" && selected.length !== order.length)
            }
            onClick={check}
          >
            {free ? "就这样说" : "检查"}
          </button>
        )}
      </div>
    </div>
  );
}
