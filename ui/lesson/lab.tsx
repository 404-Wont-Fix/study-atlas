import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { AudioLines, ArrowRight, X, Volume2 } from "lucide-react";
import { playAudioFile, speak, stop } from "./audio";
import { PHONEMES, phonemeOf } from "./phonemes";
import { shuffle, type PhonicSegment } from "./course";
declare const prefix: string;
declare function api<T>(path: string): Promise<T>;
type Row = {
  id: string;
  word: string;
  meaning: string;
  segments: PhonicSegment[];
};
type Hit = { w: Row; s: PhonicSegment };
type Turn = Hit & {
  kind: "示范" | "听写" | "辨音" | "找字母";
  options: string[];
  answer: string;
};
type Log = {
  day: string;
  kind: Turn["kind"];
  symbol: string;
  letters: string;
  ok: boolean;
  help: boolean;
  again: boolean;
};
function build(hits: Hit[]) {
  const out: Turn[] = [];
  function add(h: Hit, kind: Turn["kind"]) {
    const sound = kind === "辨音",
      answer = sound ? h.s.phoneme : h.s.letters;
    const pool = sound
      ? PHONEMES.map((x) => x.symbol)
      : [
          ...h.w.segments.map((x) => x.letters),
          ...(answer.length > 1
            ? ["ch", "sh", "th", "ck", "ph"]
            : ["b", "p", "c", "s", "m", "t"]),
        ];
    out.push({
      ...h,
      kind,
      answer,
      options: shuffle([
        answer,
        ...shuffle([...new Set(pool)].filter((x) => x !== answer)).slice(0, 3),
      ]),
    });
  }
  const a = hits[0];
  if (!a) return out;
  add(a, "示范");
  const group = [
    a,
    ...hits
      .slice(1)
      .sort(
        (x, y) =>
          Number(x.s.start === a.s.start) - Number(y.s.start === a.s.start),
      ),
  ].slice(0, 5);
  for (const h of group) add(h, "听写");
  add(group.at(-1)!, "辨音");
  add(a, "找字母");
  add(a, "听写");
  return out;
}
export function SoundLab() {
  const dialog = useRef<HTMLDialogElement>(null),
    key = prefix + "sounds.1";
  const [open, setOpen] = useState(false),
    [tab, setTab] = useState("音素"),
    [q, query] = useState(""),
    [rows, list] = useState<Row[]>([]),
    [page, go] = useState(0),
    [more, next] = useState(false),
    [msg, note] = useState(""),
    [symbol, choose] = useState("k"),
    [round, start] = useState<Turn[]>([]),
    [idx, move] = useState(0),
    [value, pick] = useState(""),
    [help, hint] = useState(false),
    [logs, save] = useState<Log[]>(() => {
      try {
        return JSON.parse(localStorage.getItem(key) || "[]");
      } catch {
        return [];
      }
    });
  const a = phonemeOf(symbol),
    t = round[idx],
    term = tab === "音素" || tab === "档案" ? symbol : q.trim();
  useEffect(() => {
    if (!open) return;
    let alive = true;
    list([]);
    next(false);
    note("正在查找已学词…");
    const timer = setTimeout(
      () =>
        api<{ rows: Row[]; more: boolean; migrated: boolean }>(
          "lesson/sounds?offset=" +
            page * 24 +
            "&q=" +
            encodeURIComponent(term),
        )
          .then((r) => {
            if (alive) {
              list(r.rows);
              next(!!r.more);
              note(
                !r.migrated
                  ? "尚未安装拼读映射表，仍可试听。"
                  : !r.rows.length
                    ? "没有可用的已学例词，试试其他音。"
                    : "",
              );
            }
          })
          .catch(() => {
            if (alive) note("读取失败，请重新打开教室。");
          }),
      150,
    );
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [open, term, page, tab]);
  useEffect(() => {
    dialog.current?.querySelector("main")?.scrollTo(0, 0);
  }, [idx, open, tab, !!t]);
  const hits = rows.flatMap((w) =>
    w.segments
      .filter(
        (s) =>
          phonemeOf(s.phoneme)?.review === "ok" &&
          s.audioReady &&
          s.status === "verified" &&
          w.word.slice(s.start, s.end).toLowerCase() ===
            s.letters.toLowerCase() &&
          (tab === "字母组合"
            ? s.letters.includes(term.toLowerCase())
            : tab === "已学词" || s.phoneme === symbol),
      )
      .map((s) => ({ w, s })),
  );
  useEffect(() => {
    if (t && !value) {
      if (t.kind === "听写") speak(t.w.word);
      if (t.kind === "找字母" || t.kind === "示范") play(t.s.audio);
    }
  }, [t]);
  function begin(h: Hit) {
    stop();
    start(
      build([h, ...hits.filter((x) => x !== h && x.s.phoneme === h.s.phoneme)]),
    );
    move(0);
    pick("");
    hint(false);
    note("");
  }
  function play(file?: string) {
    if (file)
      playAudioFile(
        file,
        () => {},
        () => note("音频不可用，请改听整词。"),
      );
  }
  function finish(v: string) {
    if (!t || value) return;
    const data = [
      ...logs,
      {
        day: new Date(Date.now() + 28800000).toISOString().slice(0, 10),
        kind: t.kind,
        symbol: t.s.phoneme,
        letters: t.s.letters,
        ok: v === t.answer,
        help,
        again: round
          .slice(0, idx)
          .some(
            (x) =>
              x.kind === t.kind && x.w.id === t.w.id && x.s.start === t.s.start,
          ),
      },
    ].slice(-2000);
    save(data);
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      note("本机无法保存记录");
    }
    pick(v);
    speak(t.w.word);
  }
  const groups = [...new Set(logs.map((x) => x.symbol + " · " + x.letters))];
  return (
    <>
      <button
        onClick={() => {
          dialog.current?.showModal();
          setOpen(true);
        }}
      >
        <AudioLines />
        <span>
          <b>自由拼读</b>
          <small>辨音、补字母与同音迁移</small>
        </span>
        <ArrowRight />
      </button>
      {createPortal(
        <dialog
          ref={dialog}
          className={open ? "lx sound-lab" : "sound-lab"}
          aria-label="自由拼读"
          onClose={() => {
            stop();
            setOpen(false);
            start([]);
            pick("");
          }}
        >
          <div className="lx-shell">
            <header>
              <button
                aria-label="返回词库"
                onClick={() => dialog.current?.close()}
              >
                <X />
              </button>
              <b>自由拼读</b>
              <small>
                {t ? idx + 1 + " / " + round.length : "本机练习档案"}
              </small>
            </header>
            <main>
              <div className="sound-desk">
                {t ? (
                  <>
                    <section>
                      <small>
                        {t.kind} · {t.w.meaning}
                      </small>
                      <h1>
                        {t.w.word.slice(0, t.s.start)}
                        <mark>
                          {(t.kind === "听写" || t.kind === "找字母") &&
                          !value &&
                          !help
                            ? "＿"
                            : t.s.letters}
                        </mark>
                        {t.w.word.slice(t.s.end)}
                      </h1>
                      <button onClick={() => speak(t.w.word)}>
                        <Volume2 />
                        听整词
                      </button>{" "}
                      <button onClick={() => play(t.s.audio)}>听目标音</button>
                      {(help || value || t.kind === "示范") && (
                        <p>
                          {t.s.letters} → /{t.s.phoneme}/　
                          {phonemeOf(t.s.phoneme)?.tip}
                        </p>
                      )}
                    </section>
                    <section>
                      <h2>
                        {
                          {
                            示范: "听一听标出的部分",
                            辨音: "选出对应音标",
                            听写: "听整词，补全拼写",
                            找字母: "这个音怎样写？",
                          }[t.kind]
                        }
                      </h2>
                      {t.kind !== "示范" && (
                        <div className="sound-grid">
                          {t.options.map((v) => (
                            <button
                              key={v}
                              disabled={!!value}
                              aria-pressed={v === value}
                              onClick={() => finish(v)}
                            >
                              {t.kind === "辨音" ? "/" + v + "/" : v}
                            </button>
                          ))}
                        </div>
                      )}
                      {value ? (
                        <p role="status">
                          {t.kind === "示范"
                            ? "示范结束"
                            : value === t.answer
                              ? "答对了"
                              : "再记一次，正确答案是 " + t.answer}
                        </p>
                      ) : t.kind === "示范" ? (
                        <button onClick={() => finish(t.answer)}>
                          听完整词
                        </button>
                      ) : (
                        <button onClick={() => hint(true)}>查看提示</button>
                      )}
                      {value && (
                        <button
                          className="lx-go"
                          onClick={() => {
                            stop();
                            move(idx + 1);
                            pick("");
                            hint(false);
                            if (idx + 1 === round.length) {
                              setTab("档案");
                              go(0);
                            }
                          }}
                        >
                          {idx + 1 === round.length ? "查看档案" : "继续"}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          stop();
                          start([]);
                        }}
                      >
                        返回选音
                      </button>
                    </section>
                  </>
                ) : (
                  <>
                    <section>
                      <h1>今天练哪个音？</h1>
                      <div className="sound-grid">
                        {["音素", "字母组合", "已学词", "档案"].map((x) => (
                          <button
                            key={x}
                            aria-pressed={tab === x}
                            onClick={() => {
                              go(0);
                              setTab(x);
                              query("");
                            }}
                          >
                            {x}
                          </button>
                        ))}
                      </div>
                      {tab !== "档案" && (
                        <input
                          value={q}
                          placeholder="搜索音标、字母组合或例词"
                          onChange={(e) => {
                            query(e.target.value);
                            go(0);
                          }}
                        />
                      )}
                      {tab === "音素" && (
                        <div className="sound-grid">
                          {PHONEMES.filter((x) =>
                            (x.symbol + " " + x.example).includes(q.trim()),
                          ).map((x) => (
                            <button
                              key={x.symbol}
                              aria-pressed={symbol === x.symbol}
                              onClick={() => {
                                choose(x.symbol);
                                go(0);
                                play(x.file);
                              }}
                            >
                              /{x.symbol}/{" "}
                              {x.review === "pending" ? "待核验" : ""}
                            </button>
                          ))}
                        </div>
                      )}
                      {tab === "档案" && (
                        <>
                          <p>最近 2000 条 · 不改变正式成绩</p>
                          {!groups.length && "完成练习后会在这里显示。"}
                          {groups.map((k) => {
                            const g = logs.filter(
                              (x) => x.symbol + " · " + x.letters === k,
                            );
                            return (
                              <button
                                key={k}
                                onClick={() => {
                                  query("");
                                  choose(g[0].symbol);
                                  go(0);
                                  setTab("音素");
                                }}
                              >
                                <b>{k}</b>
                                {["听写", "辨音", "找字母"].map((d) => {
                                  const f = g.filter(
                                    (x) => x.kind === d && !x.again && !x.help,
                                  );
                                  return (
                                    <small key={d}>
                                      {d} {f.filter((x) => x.ok).length}/
                                      {f.length}
                                    </small>
                                  );
                                })}
                                <small>
                                  提示 {g.filter((x) => x.help).length} · 错{" "}
                                  {g.filter((x) => !x.ok).length} · 示范{" "}
                                  {g.filter((x) => x.kind === "示范").length} ·{" "}
                                  {new Set(g.map((x) => x.day)).size} 天
                                </small>
                              </button>
                            );
                          })}
                        </>
                      )}
                    </section>
                    <section>
                      {(tab === "音素" || tab === "档案") && (
                        <>
                          <button onClick={() => play(a?.file)}>
                            <Volume2 /> /{symbol}/　{a?.example}
                          </button>
                          <p>{a?.tip}</p>
                        </>
                      )}
                      <h2>从已学词开始</h2>
                      {hits.map((h) => (
                        <button
                          key={h.w.id + ":" + h.s.start}
                          onClick={() => begin(h)}
                        >
                          {h.w.word} · {h.s.letters} /{h.s.phoneme}/{" "}
                          <small>
                            {h.s.start === 0
                              ? "词首"
                              : h.s.end === h.w.word.length
                                ? "词尾"
                                : "词中"}{" "}
                            · {h.w.meaning}　开始练习 →
                          </small>
                        </button>
                      ))}
                      {!msg && !hits.length && (
                        <p>本页没有匹配的已审核片段。</p>
                      )}
                      {page > 0 && (
                        <button onClick={() => go(page - 1)}>上一页</button>
                      )}
                      {more && (
                        <button onClick={() => go(page + 1)}>下一页</button>
                      )}
                    </section>
                  </>
                )}
              </div>
              <p role="status">{msg}</p>
            </main>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
