import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { AudioLines, ArrowRight, X, Volume2 } from "lucide-react";
import { playAudioFile, speak, stop } from "./audio";
import { PHONEMES, phonemeOf } from "./phonemes";
import type { PhonicSegment } from "./course";
import {
  buildDrill,
  type DrillHit as Hit,
  type DrillTurn as Turn,
} from "./drill";
declare const prefix: string;
declare function api<T>(path: string): Promise<T>;
type Row = {
  id: string;
  word: string;
  meaning: string;
  segments: PhonicSegment[];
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
type ReportRow = {
  phoneme: string;
  letters: string;
  direction: string;
  n: number;
  first_n: number;
  first_ok: number;
  errors: number;
  helped: number;
  days: number;
};
export function SoundLab() {
  const dialog = useRef<HTMLDialogElement>(null),
    desk = useRef<HTMLElement>(null),
    keep = useRef(0),
    key = prefix + "sounds.1";
  const [open, setOpen] = useState(false),
    [tab, setTab] = useState("音素"),
    [q, query] = useState(""),
    [rows, list] = useState<Row[]>([]),
    [page, go] = useState(0),
    [more, next] = useState(false),
    [msg, note] = useState(""),
    [samples, setSamples] = useState<
      {
        word: string;
        reasons: string[];
        segments: { letters: string; phoneme: string; start: number; end: number }[];
      }[]
    >([]),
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
    }),
    [report, setReport] = useState<ReportRow[] | null>(null),
    [letterRows, setLetterRows] = useState<Row[]>([]);
  const a = phonemeOf(symbol),
    t = round[idx],
    term =
      tab === "音素" || tab === "档案"
        ? symbol
        : tab === "已学词"
          ? q.trim()
          : q.trim(),
    mode =
      tab === "字母组合" ? "letters" : tab === "已学词" ? "word" : "phoneme",
    review = new Date(Date.now() + 28800000).getUTCDay() === 0;
  useEffect(() => {
    if (!open) return;
    let alive = true;
    list([]);
    next(false);
    setSamples([]);
    note("正在查找已学词…");
    const timer = setTimeout(
      () =>
        api<{
          rows: Row[];
          more: boolean;
          migrated: boolean;
          samples?: typeof samples;
        }>(
          "lesson/sounds?offset=" +
            page * 24 +
            "&q=" +
            encodeURIComponent(term) +
            "&mode=" +
            mode +
            "&review=" +
            (review ? 1 : 0),
        )
          .then((r) => {
            if (alive) {
              list(r.rows);
              next(!!r.more);
              setSamples(r.samples || []);
              note(
                !r.migrated
                  ? "尚未安装拼读映射表，仍可试听。"
                  : !r.rows.length
                    ? tab === "已学词" && !q.trim()
                      ? "输入一个已学词，或回到音素入口。"
                      : "没有可用的已学例词，试试其他音。"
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
  }, [open, term, page, tab, mode, review]);
  useEffect(() => {
    const main = dialog.current?.querySelector("main");
    main?.scrollTo(0, t ? 0 : keep.current);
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
      buildDrill([
        h,
        ...hits.filter((x) => x !== h && x.s.phoneme === h.s.phoneme),
      ]),
    );
    move(0);
    pick("");
    hint(false);
    note("");
  }
  useEffect(() => {
    if (!open || tab !== "档案") return;
    let live = true;
    api<{ migrated: boolean; rows: ReportRow[] }>(
      "lesson/phonics/report?days=90",
    )
      .then((r) => {
        if (live) setReport(r.migrated ? r.rows : null);
      })
      .catch(() => {
        if (live) setReport(null);
      });
    return () => {
      live = false;
    };
  }, [open, tab]);
  useEffect(() => {
    const letter = hits[0]?.s.letters;
    if (!open || tab !== "音素" || !letter) {
      setLetterRows([]);
      return;
    }
    let live = true;
    api<{ rows: Row[] }>(
      "lesson/sounds?q=" +
        encodeURIComponent(letter) +
        "&mode=letters&offset=0",
    )
      .then((r) => {
        if (live) setLetterRows(r.rows);
      })
      .catch(() => {
        if (live) setLetterRows([]);
      });
    return () => {
      live = false;
    };
  }, [open, tab, hits[0]?.s.letters]);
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
    if (v !== t.answer) {
      const alt = hits.find(
        (h) =>
          h.s.phoneme === t.s.phoneme &&
          h.w.id !== t.w.id &&
          !round.some((x) => x.w.id === h.w.id),
      );
      if (alt) start([...round, ...buildDrill([alt]).slice(0, 1)]);
    }
  }
  const groups = [...new Set(logs.map((x) => x.symbol + " · " + x.letters))];
  const variants = [...new Set(hits.map((h) => h.s.letters))];
  const confusing = [...rows, ...letterRows]
    .flatMap((w) => w.segments)
    .filter(
      (s) =>
        variants.includes(s.letters) &&
        s.phoneme !== symbol &&
        s.status === "verified" &&
        s.audioReady,
    );
  const otherSounds = [
    ...new Set(confusing.map((s) => s.letters + " → /" + s.phoneme + "/")),
  ];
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
              <b>{round[0] ? `今天练 /${round[0].s.phoneme}/` : "自由拼读"}</b>
              <small>
                {t ? idx + 1 + " / " + round.length : "本机练习档案"}
              </small>
            </header>
            <main ref={desk}>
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
                          {!!report?.length && (
                            <>
                              {[...new Set(report.map((x) => x.phoneme))].map(
                                (ph) => {
                                  const rows = report.filter(
                                    (x) => x.phoneme === ph,
                                  );
                                  const label = (d: string) =>
                                    d === "word_to_sound" ? "听辨" : "写法";
                                  const shown = rows
                                    .filter((x) => x.first_n > 0)
                                    .map(
                                      (x) =>
                                        label(x.direction) +
                                        " " +
                                        x.first_ok +
                                        "/" +
                                        x.first_n,
                                    );
                                  const demo = logs.filter(
                                    (x) =>
                                      x.symbol === ph && x.kind === "示范",
                                  ).length;
                                  return (
                                    <button
                                      key={ph}
                                      onClick={() => {
                                        choose(ph);
                                        go(0);
                                        setTab("音素");
                                      }}
                                    >
                                      <b>/{ph}/</b>
                                      <small>
                                        {shown.join(" · ") || "暂无数据"}
                                      </small>
                                      <small>
                                        提示{" "}
                                        {rows.reduce(
                                          (n, x) => n + Number(x.helped || 0),
                                          0,
                                        )}{" "}
                                        · 错{" "}
                                        {rows.reduce(
                                          (n, x) => n + Number(x.errors || 0),
                                          0,
                                        )}{" "}
                                        · 示范 {demo} ·{" "}
                                        {Math.max(
                                          ...rows.map((x) => Number(x.days) || 0),
                                          0,
                                        )}{" "}
                                        天 · 去专项 →
                                      </small>
                                    </button>
                                  );
                                },
                              )}
                              <p>以上读自正式学习记录；下方为本机自由练。</p>
                            </>
                          )}
                          {!report?.length && (
                            <p>
                              暂无正式归档，完成主课拼读题后显示；以下是本机自由练记录。
                            </p>
                          )}
                          {!groups.length && !report?.length && "完成练习后会在这里显示。"}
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
                          {a?.review === "ok" ? (
                            <p>{a.tip}</p>
                          ) : (
                            <p className="sound-pending">口型说明待核验</p>
                          )}
                          {variants.length > 1 && (
                            <p>
                              同音不同写法：
                              {variants
                                .map((x) => `${x} /${symbol}/`)
                                .join("、")}
                            </p>
                          )}
                          {!!otherSounds.length && (
                            <p>同写法也发：{otherSounds.join("、")}</p>
                          )}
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
                            [{h.s.start},{h.s.end}) · {h.w.meaning}　开始练习
                            →
                          </small>
                        </button>
                      ))}
                      {!msg && !hits.length && (
                        <p>本页没有匹配的已审核片段。</p>
                      )}
                      {!!samples.length && (
                        <details className="sound-samples">
                          <summary>检索样本 · 排除原因</summary>
                          {samples.map((x) => (
                            <p key={x.word}>
                              <b>{x.word}</b>{" "}
                              {x.reasons.join("、")}
                              {x.segments.length
                                ? " · " +
                                  x.segments
                                    .map(
                                      (s) =>
                                        `${s.letters}[${s.start},${s.end}) /${s.phoneme}/`,
                                    )
                                    .join(" ")
                                : ""}
                            </p>
                          ))}
                        </details>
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



