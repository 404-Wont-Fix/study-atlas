import {style as speechStyle} from "./speech";
import { Blocks, activity } from "./blocks";
import { useState, useEffect, useMemo, useRef } from "react";
import { BookOpen, Volume2, Turtle, Play, Ear } from "lucide-react";
import {
  shuffle,
  optionPool,
  phonicPlaylist,
  phonicTarget,
  gapChoices,
  soundChoices,
  type Mode,
  type Word,
  type Step,
  type Draft,
  type MatchEvidence,
  type PhonicSegment,
} from "./course";
import {
  failureText,
  playAudioFile,
  probeAudio,
  speak,
  stop,
  subscribe,
  type Playing,
} from "./audio";
import {
  PLAY_LABEL,
  assetByFile,
  classifyProbe,
  phonemeOf,
  playState,
  type PlayState,
  type ProbeResult,
} from "./phonemes";
import { audioPrefs } from "./prefs";
import { tokenize } from "./words";
import { Art, type ArtMap } from "./Figure";
export type Props = {
  step: Step;
  snapshot: (data: Draft) => void;
  words: Word[];
  art: ArtMap;
  next?: string;
  locked?: boolean;
  onMode?: (mode: Mode) => void;
  submit: (
    actual: string,
    ok: boolean,
    help: boolean,
    answer: string,
    evidence?: MatchEvidence[],
  ) => void;
};

function Voice({ text }: { text: string }) {
  const [error, set] = useState(false);
  const [playing, setPlaying] = useState<Playing>(null);
  useEffect(() => subscribe(setPlaying), []);
  return (
    <div className="lx-voice">
      <button
        className={"lx-voice-btn" + (playing === "tts" ? " lx-speaking" : "")}
        aria-pressed={playing === "tts"}
        onClick={() => {
          set(false);
          speak(text, undefined, () => set(true));
        }}
      >
        <Volume2 /> 朗读
      </button>
      <button
        className={"lx-voice-btn" + (playing === "tts" ? " lx-speaking" : "")}
        onClick={() => {
          set(false);
          const prefs = audioPrefs();
          speak(
            text,
            Math.max(0.22, Math.min(prefs.slow, prefs.rate * 0.5)),
            () => set(true),
          );
        }}
      >
        <Turtle /> 慢速
      </button>
      {error && (
        <small className="lx-voice-err">设备无法朗读，可用文字继续</small>
      )}
    </div>
  );
}
function Wave() {
  const bars = [12, 22, 30, 18, 38, 26, 42, 30, 20, 28, 16, 24];
  return (
    <span className="lx-wave" aria-hidden="true">
      {bars.map((h, i) => (
        <i key={i} style={{ height: h + "px" }} />
      ))}
    </span>
  );
}
function AudioCard({ text, caption }: { text: string; caption?: string }) {
  return (
    <div className="lx-audio-card">
      <Wave />
      <Voice text={text} />
      {caption && <small className="lx-audio-caption">{caption}</small>}
    </div>
  );
}
type SegmentUnit = {
  letters: string;
  phoneme: string;
  file?: string;
  review: "ok" | "pending";
  silent?: boolean;
};
function unitsOf(w: Word): SegmentUnit[] {
  const verified = w.phonics?.segments;
  if (verified?.length)
    return verified.map((segment) => ({
      letters: segment.letters,
      phoneme: segment.phoneme,
      file: segment.silent
        ? undefined
        : segment.audio || phonemeOf(segment.phoneme)?.file,
      review: segment.audioReady === false ? "pending" : "ok",
      silent: segment.silent,
    }));
  const legacy = w.info?.parts;
  if (legacy?.length)
    return legacy.map(([letters, phoneme]) => ({
      letters,
      phoneme,
      file: phonemeOf(phoneme)?.file,
      review: "pending" as const,
    }));
  return [];
}
function Learn({ step, snapshot, words, art, submit, next }: Props) {
  const w = words.find((x) => x.id === step.id)!,
    key = w.word.toLowerCase(),
    units = useMemo(() => unitsOf(w), [w]);
  const [active, set] = useState(-1),
    [note, setNote] = useState(""),
    [probes, setProbes] = useState<Record<number, ProbeResult | "loading">>({}),
    [lastPlay, setLastPlay] = useState<"split" | "blend" | null>(null),
    [shown, reveal] = useState(!!step.draft?.revealed);
  useEffect(() => snapshot({ revealed: shown }), [shown]);
  useEffect(() => () => stop(), []);
  useEffect(() => {
    let live = true;
    const loading: Record<number, ProbeResult | "loading"> = {};
    units.forEach((unit, i) => {
      if (unit.file) loading[i] = "loading";
    });
    setProbes(loading);
    units.forEach((unit, i) => {
      if (!unit.file) return;
      void probeAudio(unit.file, true).then((result) => {
        if (!live) return;
        setProbes((old) => ({ ...old, [i]: result }));
      });
    });
    return () => {
      live = false;
    };
  }, [units]);
  function statusOf(i: number): PlayState | "loading" {
    const unit = units[i];
    if (!unit || !unit.file) return "none";
    const probe = probes[i];
    if (!probe || probe === "loading") return "loading";
    const asset = assetByFile(unit.file);
    return asset
      ? playState(
          {
            ...asset,
            review: unit.review === "pending" ? "pending" : asset.review,
          },
          probe,
        )
      : "none";
  }
  const ipa =
    units.length &&
    units
      .map((u) => u.letters)
      .join("")
      .toLowerCase() === w.word.toLowerCase()
      ? "/" + units.map((u) => u.phoneme.replaceAll("/", "")).join("") + "/"
      : "";
  const target = units[active]?.letters ?? "";
  const at = target
    ? (w.phonics?.segments?.[active]?.start ??
      units.slice(0, active).reduce((n, u) => n + u.letters.length, 0))
    : -1;
  function play(i: number, all = false, word = false) {
    if (i >= units.length) {
      set(-1);
      if (all && word) speak(w.word);
      return;
    }
    const unit = units[i];
    const probe = probes[i];
    if (!unit.file || (probe && probe !== "loading" && probe.state !== "ok")) {
      setNote(
        probe && probe !== "loading" && probe.state !== "ok"
          ? failureText(probe.state)
          : "这一段暂无录音，先听整词",
      );
      if (all) play(i + 1, true, word);
      return;
    }
    set(i);
    if (!all || i === 0) setNote("");
    playAudioFile(
      unit.file,
      () => {
        if (all) play(i + 1, true, word);
        else set(-1);
      },
      (reason) => {
        set(-1);
        setNote(failureText(reason));
        if (all) play(i + 1, true, word);
      },
    );
  }
  function playAll(mode: "split" | "blend" | "repeat") {
    const list = phonicPlaylist(units, mode, lastPlay ?? "blend");
    const chosen = list.mode;
    setLastPlay(chosen);
    play(0, true, list.word);
  }
  return (
    <div className="lx-learn">
      <div className="lx-learn-main">
        <div className="lx-pic-circle">
          <Art asset={key} art={art} fallback={w.word} />
        </div>
        <h2 className="lx-word">
          {at >= 0 ? (
            <>
              {w.word.slice(0, at)}
              <span className="lx-target">{target}</span>
              {w.word.slice(at + target.length)}
            </>
          ) : (
            w.word
          )}
        </h2>
        <Voice text={w.word} />
      </div>
      <div className="lx-learn-side">
        {shown ? (
          <div className="lx-reveal">
            <small>{ipa || "词义"}</small>
            <h2>{w.meaning}</h2>
            {w.example && (
              <button className="lx-example" onClick={() => speak(w.example!)}>
                <Volume2 /> {w.example}
              </button>
            )}
          </div>
        ) : (
          !units.length && (
            <div className="lx-reveal">
              <BookOpen size={42} />
              <h2>先试着回想</h2>
              <p>听一遍读音，想想这个词的意思。</p>
            </div>
          )
        )}
        {units.length > 0 && (
          <>
            <div className="lx-row lx-between">
              <span className="lx-side-title">逐音点读</span>
              {units.length > 0 && (
                <span className="lx-chip">
                  {active >= 0 ? `第 ${active + 1} 个音` : "逐音"}
                </span>
              )}
            </div>
            {units.length > 0 ? (
              <div className="lx-segments">
                {units.map((unit, i) => {
                  const state = statusOf(i);
                  return (
                    <button
                      key={i}
                      className={"lx-seg lx-c" + (i % 4)}
                      aria-pressed={i === active}
                      onClick={() => play(i)}
                      aria-label={
                        unit.letters +
                        " /" +
                        unit.phoneme +
                        "/ " +
                        (state === "loading" ? "检测中" : PLAY_LABEL[state])
                      }
                    >
                      <b>{unit.letters}</b>
                      <span>
                        {unit.phoneme.startsWith("/")
                          ? unit.phoneme
                          : "/" + unit.phoneme + "/"}
                      </span>
                      {state !== "loading" && (
                        <small className={"lx-seg-state is-" + state}>
                          {PLAY_LABEL[state]}
                        </small>
                      )}
                      {i === active && <span className="lx-seg-check">✓</span>}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="lx-hint">该词暂无拆分录音，先听整词。</p>
            )}
            {units.length > 0 && active >= 0 && !note && (
              <p className="lx-playing">
                <Volume2 /> 正在听第 {active + 1} 个音
              </p>
            )}
            <div className="lx-row lx-three">
              <button className="lx-outline" onClick={() => playAll("split")}>
                <Play /> 拆开听
              </button>
              <button className="lx-outline" onClick={() => playAll("blend")}>
                <Play /> 连起来听
              </button>
              <button
                className="lx-outline"
                disabled={!lastPlay}
                onClick={() => playAll("repeat")}
              >
                <Play /> 再来一次
              </button>
            </div>
            {note && <small className="lx-phonics-note">{note}</small>}
            {units.some((unit, i) => statusOf(i) === "pending") && (
              <small className="lx-phonics-note">
                “待核验”表示这段录音可用但还没确认，先以整词读音为准。
              </small>
            )}
            {units.length > 0 && (
              <div className="lx-order">
                <small>播放顺序</small>
                <div>
                  {units.map((unit, i) => (
                    <span
                      key={i}
                      className={"lx-order-step lx-c" + (i % 4)}
                      aria-current={i === active ? "step" : undefined}
                    >
                      {i + 1} · {unit.letters} /{unit.phoneme}/
                    </span>
                  ))}
                  <span className="lx-order-step">整词 {w.word}</span>
                </div>
              </div>
            )}
            {units.length > 0 && (
              <div className="lx-hint">
                点字母块单独听。播放时单词同步标出位置。
              </div>
            )}
          </>
        )}
        <div className="lx-learn-foot">
          <small>{next ? `下一步 ${next}` : "继续下一题"}</small>
          {shown ? (
            <button
              className="lx-go"
              onClick={() => submit("", true, false, "")}
            >
              {units.length > 0 ? "去试一试 →" : "记住了，继续 →"}
            </button>
          ) : (
            <button className="lx-go" onClick={() => reveal(true)}>
              看看意思
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
function Match({ step, snapshot, words, submit, locked }: Props) {
  const group = step.group!,
    saved = step.draft,
    right = useMemo(() => saved?.order ?? shuffle(group), [group]),
    [pick, set] = useState(saved?.selected ?? ""),
    [done, save] = useState<string[]>(saved?.completed ?? []),
    [miss, mark] = useState(!!saved?.evidence?.some((e) => !e.ok)),
    [evidence, addEvidence] = useState<MatchEvidence[]>(saved?.evidence ?? []),
    [help, hint] = useState(!!saved?.help),
    [msg, note] = useState(""),
    [bad, setBad] = useState<string[]>([]),
    [textMode, setTextMode] = useState(!!saved?.textOnly),
    [rightPick, selectRight] = useState("");
  useEffect(
    () =>
      snapshot({
        selected: pick,
        completed: done,
        order: right,
        evidence,
        help,
        textOnly: textMode,
      }),
    [pick, done, right, evidence, help, textMode],
  );
  const word = (id: string) => words.find((w) => w.id === id)!;
  const silent =
    textMode || audioPrefs().volume === 0 || (!("speechSynthesis" in window)&&speechStyle().provider==="browser");
  const flash = (ids: string[]) => {
    setBad(ids);
    window.setTimeout(() => setBad([]), 380);
  };
  const pairs = done.length / 2;
  function choose(id: string, pickOverride = pick) {
    const pick = pickOverride;
    selectRight("");
    if (locked || !pick) return;
    const correct = word(id).meaning === word(pick).meaning;
    const pair = word(id).word;
    const flags = { textOnly: silent, assisted: help || silent };
    if (!correct) {
      flash([pick, id]);
      mark(true);
      addEvidence((old) => [
        ...old,
        {
          ...flags,
          id: pick,
          input: pair,
          ok: false,
          retry: evidence.some((x) => x.id === pick),
        },
      ]);
      note(silent ? "再试试另一个意思" : "再听一次，试试另一个意思");
      return;
    }
    const used = id;
    const next = [...done, "left:" + pick, "right:" + used];
    const nextEvidence = [
      ...evidence,
      {
        ...flags,
        id: pick,
        input: pair,
        ok: true,
        retry: evidence.some((x) => x.id === pick && !x.ok),
      },
    ];
    save(next);
    addEvidence(nextEvidence);
    set("");
    if (next.length === group.length * 2) {
      snapshot({
        selected: "",
        completed: next,
        order: right,
        evidence: nextEvidence,
        help,
        textOnly: silent,
      });
      submit("", !miss, help || silent, "全部配对完成", nextEvidence);
    }
    note("配对成功");
  }

  const current = pick || group[0];
  return (
    <div className="lx-match">
      <div className="lx-match-board">
        <div className="lx-match-heads">
          <span>{silent ? "选英文" : "听发音"}</span>
          <span>选意思</span>
        </div>
        <div className="lx-match-grid">
          {[group, right].map((col, i) => (
            <div key={i} className="lx-match-col">
              {col.map((id) => {
                const matched = done.includes((i ? "right:" : "left:") + id);
                return (
                  <button
                    key={id}
                    className={
                      "lx-match-item" +
                      (matched ? " lx-match-done" : "") +
                      (bad.length && (i ? bad[1] === id : bad[0] === id)
                        ? " lx-match-bad"
                        : "")
                    }
                    disabled={matched || locked}
                    aria-label={
                      !i && !silent && !matched && !help
                        ? "音频 " + (group.indexOf(id) + 1)
                        : undefined
                    }
                    aria-pressed={i ? rightPick === id : pick === id}
                    onClick={() =>
                      i
                        ? pick
                          ? choose(id)
                          : silent
                            ? selectRight(id)
                            : note("先点左边的发音")
                        : silent && rightPick
                          ? choose(rightPick, id)
                          : (set(id),
                            !silent &&
                              speak(word(id).word, undefined, () => {
                                setTextMode(true);
                                note("朗读不可用，已切换文字配对");
                              }))
                    }
                  >
                    {i ? (
                      <>
                        {word(id).meaning}
                        {matched && <span className="lx-tick">✓</span>}
                      </>
                    ) : help || matched || silent ? (
                      <>
                        {word(id).word}
                        {matched && <span className="lx-tick">✓</span>}
                      </>
                    ) : (
                      <>
                        <Volume2 /> <Wave />
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="lx-match-side">
        <div className="lx-match-side-head">
          <Ear /> 配对进度
        </div>
        <p className="lx-match-count">
          {pairs} / {group.length}
        </p>
        <div className="lx-match-bar">
          <i style={{ width: (pairs / group.length) * 100 + "%" }} />
        </div>
        <p className="lx-match-now">
          {silent
            ? "选择英文和对应的意思"
            : pick
              ? `正在听第 ${group.indexOf(pick) + 1} 个声音`
              : "点左边的发音开始"}
        </p>
        {!silent && <Voice text={word(current).word} />}
        <small className="lx-audio-caption">
          {silent ? "配好的卡片留在原位。" : "可以重听。配好的卡片留在原位。"}
        </small>
        {!locked && !silent && !help && (
          <button className="lx-outline lx-wide" onClick={() => hint(true)}>
            显示英文
          </button>
        )}
        <button
          className="lx-outline lx-wide"
          disabled={silent || locked}
          onClick={() => {
            stop();
            setTextMode(true);
          }}
        >
          现在不方便听
        </button>
      </div>
      <div className="lx-match-mobile">
        {!locked && !silent && !help && (
          <button className="lx-outline" onClick={() => hint(true)}>
            显示英文
          </button>
        )}
        {!locked && !silent && (
          <button
            className="lx-outline"
            onClick={() => {
              stop();
              setTextMode(true);
            }}
          >
            现在不方便听
          </button>
        )}
      </div>
      <small role="status" className="lx-match-msg">
        {msg}
      </small>
    </div>
  );
}
function Dialogue({ step, snapshot, locked, words, art, submit }: Props) {
  const story = step.story!,
    n = step.line!,
    line = story.lines[n],
    tiles = line?.mode === "tiles";
  const [chosen, set] = useState<number[]>(step.draft?.chosen ?? []),
    [hint, show] = useState(step.draft?.hint ?? ""),
    [help, mark] = useState(!!step.draft?.help);
  const tokens = tokenize(line?.say ?? "")
      .filter((t) => t.word)
      .map((t) => t.text),
    options = useMemo(
      () => step.draft?.order ?? shuffle(line ? tokens : story.options),
      [line, story],
    );
  useEffect(
    () => snapshot({ chosen, order: options, help, hint }),
    [chosen, options, help, hint],
  );
  const transcript = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = transcript.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [n]);
  return (
    <div className="lx-story">
      <div className="lx-transcript" ref={transcript}>
        <p className="lx-story-intro">{story.intro}</p>
        {story.lines.slice(0, n + 1).map((l, i) => (
          <div className="lx-line" key={i}>
            <Art asset={l.who === "A" ? "cat" : "guest"} art={art} />
            <div>
              <button aria-label="朗读整句" onClick={() => speak(l.say)}>
                <Volume2 />
              </button>
              {i === n && tiles ? (
                "听音后排列词块"
              ) : (
                <SentenceWords
                  text={l.say}
                  gloss={story.gloss}
                  lookup={(word) =>
                    words.find((x) => x.word.toLowerCase() === word)
                  }
                />
              )}
            </div>
            <Art asset={l.prop} art={art} />
          </div>
        ))}
      </div>
      <div className="lx-interact" inert={locked}>
        <small>{hint}</small>
        {step.fork ? (
          <>
            <h3>你想怎样继续？</h3>
            <small>自由选择，不计分</small>
            {story.fork?.map((x) => (
              <button
                key={x.optionId}
                onClick={() => submit(x.optionId, true, false, "")}
              >
                {x.label}
              </button>
            ))}
          </>
        ) : tiles ? (
          <>
            <div className="lx-row">
              {chosen.map((id, i) => (
                <button
                  key={id}
                  onClick={() => set(chosen.filter((_, j) => i !== j))}
                >
                  {options[id]}
                </button>
              ))}
            </div>
            <div className="lx-row">
              {options.map((t, i) => (
                <button
                  key={i}
                  disabled={chosen.includes(i)}
                  onClick={() => set([...chosen, i])}
                >
                  {t}
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                show(line.say);
                mark(true);
              }}
            >
              显示英文
            </button>
            <button
              className="lx-go"
              disabled={chosen.length !== tokens.length}
              onClick={() => {
                const text = chosen.map((i) => options[i]).join(" ");
                submit(
                  text,
                  text.toLowerCase() === tokens.join(" ").toLowerCase(),
                  help,
                  line.say + " · " + line.zh,
                );
              }}
            >
              检查
            </button>
          </>
        ) : line ? (
          <>
            <button
              onClick={() => {
                show(line.zh);
                mark(true);
              }}
            >
              查看中文
            </button>
            <button
              className="lx-go"
              onClick={() => submit("", true, help, "")}
            >
              继续
            </button>
          </>
        ) : (
          <>
            <h3>{story.ask}</h3>
            {options.map((t, i) => (
              <button
                key={t}
                aria-pressed={chosen[0] === i}
                disabled={locked}
                onClick={() => set([i])}
              >
                {t}
              </button>
            ))}
            {!locked && (
              <button
                className="lx-go"
                disabled={!chosen.length}
                onClick={() => {
                  const i = chosen[0];
                  if (i === undefined) return;
                  const t = options[i];
                  submit(
                    t,
                    t === story.options[0],
                    help,
                    story.options[0] + " · " + story.why,
                  );
                }}
              >
                检查
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
function SentenceWords({
  target,
  text,
  gloss,
  lookup,
}: {
  target?: string;
  text: string;
  gloss?: Record<string, string>;
  lookup: (word: string) => Word | undefined;
}) {
  const [tag, setTag] = useState<{
    word: string;
    text: string;
    at: number;
    top: number;
    left: number;
  } | null>(null);
  useEffect(() => {
    if (!tag) return;
    const away = (e: Event) => {
      const target = e.target;
      if (target instanceof Element && target.closest(".lx-gloss, .lx-token"))
        return;
      setTag(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setTag(null);
      }
    };
    const dlg = document.querySelector("dialog.lx");
    const cancel = (e: Event) => {
      e.preventDefault();
      setTag(null);
    };
    dlg?.addEventListener("cancel", cancel);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key, true);
    return () => {
      dlg?.removeEventListener("cancel", cancel);
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key, true);
    };
  }, [tag]);
  const word = tag
    ? gloss?.[tag.word]
      ? undefined
      : lookup(tag.word)
    : undefined;
  const meaning = tag
    ? (gloss?.[tag.word] ?? word?.meaning ?? "本句义暂未收录")
    : "";
  return (
    <>
      <span className="lx-sentence-words">
        {tokenize(text).map((t, i) =>
          target && t.word === target.toLowerCase() ? (
            <mark key={i}>{t.text}</mark>
          ) : t.word ? (
            <button
              key={i}
              type="button"
              className={"lx-token" + (tag?.at === i ? " lx-token-on" : "")}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const width = 236;
                const height = 168;
                const left = Math.min(
                  Math.max(12, rect.left + rect.width / 2 - width / 2),
                  Math.max(12, window.innerWidth - width - 12),
                );
                const below = rect.bottom + 8;
                const top =
                  below + height > window.innerHeight
                    ? Math.max(12, rect.top - height - 8)
                    : below;
                setTag({ word: t.word, text: t.text, at: i, top, left });
                speak(t.text);
              }}
            >
              {t.text}
            </button>
          ) : (
            <span key={i}>{t.text}</span>
          ),
        )}
      </span>
      {tag && (
        <div
          className="lx-gloss"
          role="dialog"
          aria-label={`${tag.word} 的释义`}
          style={{ top: tag.top, left: tag.left }}
        >
          <b>{tag.text}</b>
          <p>{meaning}</p>
          <div className="lx-gloss-acts">
            <button type="button" onClick={() => speak(tag.word)}>
              <Volume2 /> 再听
            </button>
            <button type="button" onClick={() => speak(text)}>
              <Play /> 整句
            </button>
          </div>
        </div>
      )}
    </>
  );
}
function firstUnit(w: Word) {
  const segment = w.info?.parts?.[0]?.[0];
  return segment && w.word.toLowerCase().startsWith(segment.toLowerCase())
    ? w.word.slice(0, segment.length)
    : w.word[0];
}
function poolFor(mode: Mode, w: Word, words: Word[], art: ArtMap): string[] {
  if (mode === "gap") return gapChoices(w, words).slice(0, 8);
  if (mode === "sound") return soundChoices("", words).slice(0, 8);
  const zhMode = ["image", "meaning", "audioMeaning", "context"].includes(mode);
  const list = optionPool(w, words, zhMode ? "zh" : "en");
  return mode === "image"
    ? list.filter((text) => {
        const target = words.find((x) => x.meaning === text);
        return !!target && !!art[target.word.toLowerCase()];
      })
    : list;
}
const degrade: Partial<Record<Mode, Mode>> = {
  image: "meaning",
  picture: "reverse",
  listen: "meaning",
  audioMeaning: "meaning",
};
export function shownMode(step: Step, words: Word[], art: ArtMap): Mode {
  const w = words.find((x) => x.id === step.id);
  let mode: Mode = step.mode;
  if (!w) return mode;
  if ((mode === "image" || mode === "picture") && !art[w.word.toLowerCase()])
    mode = mode === "image" ? "meaning" : "reverse";
  // 没有已审核片段、静音、一对多或缺音素录音时，改整词练习，不猜映射。
  if ((mode === "sound" || mode === "phoneme") && phonicTarget(w) === undefined)
    mode = "gap";
  if (
    !["gap", "sound", "phoneme", "recall", "dictation"].includes(mode) &&
    poolFor(mode, w, words, art).length < (step.test ? 2 : 3)
  ) {
    const next = degrade[mode];
    if (next) mode = next;
  }
  return mode;
}
function PhonicsContrast({
  word,
  segment,
  words,
}: {
  word: Word;
  segment: PhonicSegment;
  words: Word[];
}) {
  const other = useMemo(() => {
    const phoneme = segment.phoneme.trim().toLowerCase();
    for (const candidate of words) {
      if (candidate.id === word.id) continue;
      const hit = (candidate.phonics?.segments ?? []).find(
        (x) =>
          x.phoneme.trim().toLowerCase() === phoneme &&
          x.letters.toLowerCase() !== segment.letters.toLowerCase(),
      );
      if (hit) return { word: candidate.word, segment: hit };
    }
    return undefined;
  }, [word.id, segment, words]);
  if (!other)
    return (
      <small className="lx-phonics-note">
        /{segment.phoneme}/ 在本组暂无对照词，记住它在这个词里的写法。
      </small>
    );
  return (
    <div className="lx-phonics-contrast">
      <small>对照 · 同一个音，不同写法与位置</small>
      <div className="lx-pair">
        <span>
          <b>{word.word}</b>
          <i>
            {segment.letters} · 第 {segment.start + 1} 位起
          </i>
        </span>
        <span>
          <b>{other.word}</b>
          <i>
            {other.segment.letters} · 第 {other.segment.start + 1} 位起
          </i>
        </span>
      </div>
      <small>
        都包含 /{segment.phoneme}
        /，但字母组合不同，不能把所有同音都归到一种写法。
      </small>
    </div>
  );
}
function Question({
  step,
  snapshot,
  words,
  art,
  submit,
  locked,
  onMode,
}: Props) {
  const w = words.find((x) => x.id === step.id)!,
    origin = step.mode,
    [help, hint] = useState(!!step.draft?.help),
    [value, set] = useState(step.draft?.input ?? ""),
    [picked, setPicked] = useState<number | null>(() => {
      const i =
        step.draft?.order?.findIndex((t) => t === step.draft?.selected) ?? -1;
      return i < 0 ? null : i;
    }),
    [textOnly, setTextOnly] = useState(!!step.draft?.textOnly);
  const plan = useMemo(() => {
    const base = textOnly ? "meaning" : shownMode(step, words, art);
    const build = (mode: Mode) => poolFor(mode, w, words, art);
    let mode = base;
    let pool = build(mode);
    const next: Partial<Record<Mode, Mode>> = {
      image: "meaning",
      picture: "reverse",
      listen: "meaning",
      audioMeaning: "meaning",
    };
    const locked = ["gap", "sound", "phoneme", "recall", "dictation"].includes(
      mode,
    );
    if (!locked && pool.length < (step.test ? 2 : 3) && next[mode]) {
      mode = next[mode]!;
      pool = build(mode);
    }
    const target = w.phonics?.segments?.[step.part ?? 0];
    const answerText =
      mode === "gap"
        ? (target?.letters ?? firstUnit(w))
        : mode === "sound" || mode === "phoneme"
          ? (target?.phoneme ?? "")
          : ["image", "meaning", "audioMeaning", "context"].includes(mode)
            ? w.meaning
            : w.word;
    if (mode === "phoneme")
      return {
        mode,
        answer: answerText,
        choices: (w.phonics?.segments ?? []).map((segment, id) => ({
          id,
          text: segment.letters,
        })),
      };
    const list =
      (step.draft?.textOnly === textOnly &&
      step.draft.order?.includes(answerText)
        ? step.draft.order
        : undefined) ??
      shuffle([
        answerText,
        ...shuffle(
          [...new Set(pool)].filter(
            (x) => x.toLowerCase() !== answerText.toLowerCase(),
          ),
        ).slice(0, 3),
      ]);
    return {
      mode,
      answer: answerText,
      choices: list.map((text, id) => ({ id, text })),
    };
  }, [step, w, words, art, textOnly]);
  const m = plan.mode;
  const phonic = w.phonics?.segments?.[step.part ?? 0];
  useEffect(() => onMode?.(m), [m, onMode]);
  const zh = ["image", "meaning", "audioMeaning", "context"].includes(m);
  const audioMode = ["listen", "audioMeaning"].includes(m);
  const answer = plan.answer;
  const choices = plan.choices;
  useEffect(
    () =>
      snapshot({
        help,
        input: value,
        selected: picked === null ? undefined : choices[picked]?.text,
        order: choices.map((c) => c.text),
        textOnly,
      }),
    [help, value, picked, choices, textOnly],
  );
  const typing =
    m === "phoneme"
      ? false
      : m === "recall" || m === "dictation" || choices.length === 1;
  const long = choices.some(
    (c) => c.text.length > 9 || /[，。？！,.?!]/.test(c.text),
  );
  const head =
    m === "image" || m === "meaning"
      ? w.word
      : m === "picture"
        ? ""
        : m === "reverse"
          ? w.meaning
          : m === "gap"
            ? locked
              ? w.word
              : w.word.slice(0, phonic?.start ?? 0) +
                "＿" +
                w.word.slice(phonic?.end ?? firstUnit(w).length)
            : m === "recall"
              ? w.meaning
              : "";
  const sentence = m === "context" ? w.verifiedContext!.sentence : "";
  const guide = help;
  const showVoice = [
    "image",
    "meaning",
    "reverse",
    "picture",
    "listen",
    "audioMeaning",
    "gap",
    "dictation",
    "context",
    "sound",
  ].includes(m);
  const pictureOf = (text: string): string | undefined => {
    const target = words.find((x) => x.meaning === text);
    return target && art[target.word.toLowerCase()]
      ? target.word.toLowerCase()
      : undefined;
  };
  const mainPicture = m === "picture" ? w.word.toLowerCase() : undefined;
  function check(t: string) {
    const ok =
      phonic && (m === "sound" || m === "phoneme")
        ? t.trim().toLowerCase() === phonic.phoneme.trim().toLowerCase()
        : t.trim().toLowerCase() === answer.toLowerCase();
    if (ok && m === "gap") speak(w.word);
    submit(
      t,
      ok,
      help,
      m === "sound" || m === "phoneme" ? w.word + " · " + answer : answer,
    );
  }
  function submitPhoneme(index: number) {
    const list = w.phonics?.segments ?? [];
    const segment = list[index],
      target = list[step.part ?? 0];
    if (!segment || !target) return;
    const same =
      segment.phoneme.trim().toLowerCase() ===
      target.phoneme.trim().toLowerCase();
    submit(
      same ? target.phoneme : segment.phoneme,
      same,
      help,
      w.word + " · " + target.phoneme,
    );
  }
  function choose(i: number) {
    setPicked((old) => (old === i ? null : i));
  }
  const hintRow = step.test ? (
    <button onClick={() => check("")}>不会，交卷</button>
  ) : (
    <>
      {help ? (
        <small className="lx-help-shown">
          {w.word} · {w.meaning}
        </small>
      ) : (
        <button
          className={m === "gap" ? "lx-hint-btn" : "lx-link"}
          onClick={() => hint(true)}
        >
          需要提示
        </button>
      )}
      {!typing && (
        <button className="lx-link" onClick={() => check("")}>
          暂时不会
        </button>
      )}
    </>
  );
  const optionClass = (i: number, text: string) => {
    if (locked)
      return text === answer
        ? "lx-right"
        : picked === i && text !== answer
          ? "lx-wrong"
          : "";
    return picked === i ? "lx-picked" : "";
  };
  const prompt =
    m === "gap" ? (
      <div className="lx-prompt-card">
        <AudioCard text={w.word} />
        <div className="lx-slot">
          <b>{w.word.slice(0, phonic?.start ?? 0)}</b>
          <span className="lx-blank">
            {locked ? answer : picked !== null ? choices[picked]?.text : "＿"}
          </span>
          <b>{w.word.slice(phonic?.end ?? firstUnit(w).length)}</b>
        </div>
        <small className="lx-slot-hint">空位可以放下一组字母</small>
      </div>
    ) : audioMode || m === "dictation" ? (
      <AudioCard text={w.word} caption="再听几次也可以" />
    ) : m === "sound" ? (
      <div className="lx-prompt-card">
        <h2 className="lx-word">
          {phonic ? (
            <>
              {w.word.slice(0, phonic.start)}
              <u>{w.word.slice(phonic.start, phonic.end)}</u>
              {w.word.slice(phonic.end)}
            </>
          ) : (
            w.word
          )}
        </h2>
        <Voice text={w.word} />
        {phonic && (
          <div className="lx-row">
            {phonic.audioReady ? (
              <button
                type="button"
                className="lx-link"
                onClick={() =>
                  playAudioFile(
                    phonic.audio,
                    () => undefined,
                    () => undefined,
                  )
                }
              >
                听这个音
              </button>
            ) : (
              <small className="lx-phonics-note">
                暂无音素录音，先听整词再作答
              </small>
            )}
          </div>
        )}
      </div>
    ) : m === "phoneme" ? (
      <div className="lx-prompt-card">
        <h2 className="lx-phoneme">/{phonic?.phoneme ?? "?"}/</h2>
        {phonic?.audioReady ? (
          <button
            type="button"
            className="lx-link"
            onClick={() =>
              playAudioFile(
                phonic.audio,
                () => undefined,
                () => undefined,
              )
            }
          >
            听这个音
          </button>
        ) : (
          <small className="lx-phonics-note">暂无音素录音，按文字作答</small>
        )}
        <b>{w.word}</b>
        <Voice text={w.word} />
        <small className="lx-slot-hint">在这个词中选出发该音的字母</small>
      </div>
    ) : (
      <div className="lx-prompt-card">
        {head && <h2 className="lx-word">{head}</h2>}
        {m === "image" && guide && <p className="lx-guide-zh">{w.meaning}</p>}
        {sentence && step.test && !locked && <p>{sentence}</p>}
        {sentence && (!step.test || locked) && (
          <div className="lx-sentence-text">
            <SentenceWords
              target={locked ? undefined : w.word}
              text={sentence}
              lookup={(word) =>
                words.find((x) => x.word.toLowerCase() === word)
              }
            />
          </div>
        )}
        {mainPicture && (
          <div className="lx-pic-main">
            <Art asset={mainPicture} art={art} fallback={w.word} />
          </div>
        )}
        {showVoice && ((m !== "reverse" && m !== "picture") || locked) && (
          <Voice text={m === "context" ? sentence : w.word} />
        )}
      </div>
    );
  return (
    <div className={"lx-q lx-q-" + m}>
      {prompt}
      <div className="lx-answer">
        {m === "phoneme" ? (
          <>
            <div className="lx-seg-picks">
              {(w.phonics?.segments ?? []).map((segment, i) => {
                const chosen = picked === i;
                const right = locked && segment.phoneme.trim().toLowerCase() === phonic?.phoneme.trim().toLowerCase();
                return (
                  <button
                    key={i}
                    type="button"
                    className={
                      "lx-seg-pick" +
                      (right
                        ? " lx-right"
                        : chosen && locked
                          ? " lx-wrong"
                          : chosen
                            ? " lx-picked"
                            : "")
                    }
                    aria-pressed={chosen}
                    disabled={locked}
                    onClick={() => choose(i)}
                  >
                    <b>{segment.letters}</b>
                    <small>
                      {segment.start === 0
                        ? "词首"
                        : segment.end === w.word.length
                          ? "词尾"
                          : "第 " + (segment.start + 1) + " 位"}
                    </small>
                  </button>
                );
              })}
            </div>
            {locked && phonic && (
              <PhonicsContrast word={w} segment={phonic} words={words} />
            )}
            {!locked && <div className="lx-opt-foot">{hintRow}</div>}
            {!locked && (
              <button
                className="lx-go"
                disabled={picked === null}
                onClick={() => {
                  if (picked !== null) submitPhoneme(picked);
                }}
              >
                检查
              </button>
            )}
          </>
        ) : typing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!locked) check(value);
            }}
          >
            <input
              aria-label="答案"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={zh ? "输入中文释义" : "输入英文"}
              value={value}
              disabled={locked}
              onChange={(e) => set(e.target.value)}
            />
            {!locked && <div className="lx-row">{hintRow}</div>}
            {!locked && (
              <button className="lx-go" disabled={!value.trim()}>
                检查
              </button>
            )}
          </form>
        ) : (
          <>
            {m === "image" || m === "picture" ? (
              <div className="lx-grid lx-pics">
                {choices.map((c, i) => {
                  const asset = m === "image" ? pictureOf(c.text) : undefined;
                  return (
                    <button
                      key={c.id}
                      className={optionClass(i, c.text)}
                      aria-pressed={picked === i}
                      aria-disabled={locked && m !== "picture"}
                      onClick={() =>
                        locked ? m === "picture" && speak(c.text) : choose(i)
                      }
                    >
                      {asset ? (
                        <Art asset={asset} art={art} fallback={c.text} />
                      ) : (
                        c.text
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div
                className={
                  m === "gap"
                    ? "lx-letters"
                    : long || choices.some((c) => c.text.length > 6)
                      ? "lx-stack"
                      : "lx-grid"
                }
              >
                {choices.map((c, i) => (
                  <button
                    key={c.id}
                    className={optionClass(i, c.text)}
                    aria-pressed={picked === i}
                    aria-disabled={
                      locked &&
                      !(
                        m === "reverse" ||
                        m === "listen" ||
                        m === "audioMeaning"
                      )
                    }
                    onClick={() =>
                      locked
                        ? (m === "reverse" ||
                            m === "listen" ||
                            m === "audioMeaning") &&
                          speak(c.text)
                        : choose(i)
                    }
                  >
                    {c.text}
                  </button>
                ))}
              </div>
            )}
            {!locked && <div className="lx-opt-foot">{hintRow}</div>}
            {audioMode && !locked && (
              <button
                className="lx-wide lx-outline"
                onClick={() => {
                  hint(true);
                  stop();
                  setPicked(null);
                  setTextOnly(true);
                  onMode?.("meaning");
                }}
              >
                现在不方便听
              </button>
            )}
            {!locked && (
              <button
                className="lx-go"
                disabled={picked === null}
                onClick={() => {
                  if (picked !== null) check(choices[picked].text);
                }}
              >
                检查
              </button>
            )}
          </>
        )}
        {m === "sound" && locked && phonic && (
          <PhonicsContrast word={w} segment={phonic} words={words} />
        )}
      </div>
    </div>
  );
}
export const plugins = {
  rebuild: Blocks,
  learn: Learn,
  match: Match,
  story: Dialogue,
  image: Question,
  picture: Question,
  meaning: Question,
  reverse: Question,
  listen: Question,
  audioMeaning: Question,
  gap: Question,
  recall: Question,
  dictation: Question,
  context: Question,
  sound: Question,
  phoneme: Question,
};
export function Task(props: Props) {
  useEffect(() => () => stop(), []);
  const Plugin =
    props.step.mode === "context" &&
    activity(props.words.find((x) => x.id === props.step.id)!)
      ? Blocks
      : plugins[props.step.mode];
  return <Plugin {...props} />;
}
