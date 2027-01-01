import { activity } from "./blocks";
import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  X,
  CheckCircle,
  MinusCircle,
  RefreshCw,
  Volume2,
  BookOpen,
  Ear,
  AudioLines,
  PenLine,
  MessageCircle,
  Trophy,
} from "lucide-react";
import {
  course,
  fromScene,
  labels,
  titles,
  record,
  type Word,
  type Step,
  type Draft,
  type Plan,
  type Story,
  type Scene,
  type MatchEvidence,
} from "./course";
import { artwork } from "./art";
import type { ArtMap } from "./Figure";
import { stop, speak } from "./audio";
import { chime } from "./fx";
import { calm } from "./prefs";
import { Art } from "./Figure";
import { Task, shownMode } from "./tasks";
import type { Mode } from "./course";
import "./player.css";
const localArt: ArtMap = Object.fromEntries(
  Object.entries(artwork).map(([key, svg]) => [key, { svg, rev: 0 }]),
);
// Classic host supplies its authenticated request function and data-source namespace.
declare const prefix: string;
declare function api<T>(path: string, body?: unknown): Promise<T>;
type Feedback = {
  ok: boolean;
  answer: string;
  help: boolean;
  actual: string;
  skipped?: boolean;
};
type Run = {
  guided?: string[];
  history?: Plan["history"];
  misses?: string[];
  unit?: { id: string; mode: Mode; ok: boolean }[];
  resumeId?: string;
  path?: string[];
  storyLog?: { line: number; ok: boolean; help: boolean }[];
  request?: string;
  fallback?: string;

  date: string;
  goal: number;
  words: Word[];
  steps: Step[];
  index: number;
  events: ReturnType<typeof record>[];
  batch: string;
  combo: number;
  total: number;
  correct: number;
  feedback?: Feedback;
  inserted?: boolean;
  syncing?: boolean;
  match?: { ok: number; fix: number };
};
type Manifest = {
  templates: { id: string; plugins: string[] }[];
  plugins: { id: string }[];
};
const message = (e: unknown) =>
  e instanceof Error ? e.message : "请检查网络后重试";
const modeIcon: Record<string, typeof BookOpen> = {
  learn: BookOpen,
  image: BookOpen,
  picture: BookOpen,
  meaning: BookOpen,
  reverse: BookOpen,
  listen: Ear,
  audioMeaning: Ear,
  match: Ear,
  rebuild: PenLine,
  gap: PenLine,
  recall: PenLine,
  dictation: PenLine,
  context: BookOpen,
  sound: AudioLines,
  phoneme: AudioLines,
  story: MessageCircle,
};
export function openLesson() {
  if (document.getElementById("atlas-native-lesson")) return;
  const opener =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  const dialog = document.createElement("dialog");
  dialog.id = "atlas-native-lesson";
  dialog.className = "lx";
  dialog.setAttribute("aria-label", "互动学词");
  document.body.append(dialog);
  const root = createRoot(dialog);
  dialog.onclose = () => {
    stop();
    root.unmount();
    dialog.remove();
    window.dispatchEvent(new Event("lesson-close"));
    if (opener?.isConnected) opener.focus();
  };
  dialog.showModal();
  root.render(<Player owner={prefix} close={() => dialog.close()} />);
}
function Player({ owner, close }: { owner: string; close: () => void }) {
  const key = owner + "nativeLesson.1";
  const [run, set] = useState<Run>(),
    [art, setArt] = useState<ArtMap>(localArt),
    [busy, lock] = useState(true),
    [note, notify] = useState(""),
    [saved, finish] = useState(false),
    [burst, pop] = useState(false),
    [shown, setShown] = useState<Mode>();
  const generation = useRef(0);
  const alive = useRef(true),
    started = useRef(Date.now()),
    main = useRef<HTMLElement>(null);
  function store(r: Run) {
    if (!alive.current || owner !== prefix) return;
    r.steps = r.steps.map((x) =>
      x.uid ? x : { ...x, uid: crypto.randomUUID() },
    );
    try {
      localStorage.setItem(key, JSON.stringify(r));
    } catch {
      notify("本机存储不足，关闭前请先完成同步");
    }
    if (r.index !== run?.index) setShown(undefined);
    set(r);
  }
  async function load() {
    lock(true);
    notify("");
    try {
      let old: Run | null = null;
      const raw = localStorage.getItem(key);
      try {
        old = raw ? JSON.parse(raw) : null;
      } catch {
        if (raw) localStorage.setItem(key + ".invalid", raw);
      }
      if (old?.syncing) {
        set(old);
        notify("上次提交未确认，请重试同步");
        return;
      }
      const [p, library] = await Promise.all([
        api<Plan>("study/plan"),
        api<{ assets: { asset: string; svg: string; rev?: number }[] }>(
          "lesson/assets",
        ).catch(() => ({ assets: [] })),
      ]);
      const pictures = {
        ...artwork,
        ...Object.fromEntries(library.assets.map((a) => [a.asset, a.svg])),
      };
      const loaded: ArtMap = { ...localArt };
      for (const item of library.assets)
        loaded[item.asset] = { svg: item.svg, rev: Number(item.rev) || 1 };
      setArt(loaded);
      const { words, steps, review } = course(p, pictures);
      if (
        old &&
        old.date === p.date &&
        old.goal === p.settings.dailyNew &&
        old.words.every((x) =>
          words.some(
            (w) => w.id === x.id && w.rev === x.rev && w.tries === x.tries,
          ),
        )
      ) {
        set(old);
        return;
      }
      if (old?.batch) {
        localStorage.setItem(key + ".backup." + old.batch, JSON.stringify(old));
        localStorage.removeItem(key);
        notify("计划已变化，原进度已在本机备份。");
      }
      if (!steps.length) {
        notify(
          review
            ? "今天只复习，暂时没有到期词。"
            : "今日计划已完成或词库为空。",
        );
        return;
      }
      store({
        words,
        steps,
        guided: p.guided,
        history: p.history,
        misses: p.evidence?.filter((x) => x.errors > 0).map((x) => x.id),
        date: p.date,
        goal: p.settings.dailyNew,
        index: 0,
        events: [],
        total: 0,
        correct: 0,
        combo: 0,
        batch: crypto.randomUUID(),
      });
    } catch (e) {
      notify(message(e));
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    started.current = Date.now();
    stop();
    main.current?.scrollTo(0, 0);
  }, [run?.index]);
  const s = run?.steps[run.index];
  const draft = useRef<{ step: Step; data: Draft } | null>(null);
  function snapshot(data: Draft) {
    if (!run || !s || run.feedback || owner !== prefix || !alive.current)
      return;
    draft.current = { step: s, data };
    const steps = run.steps.slice();
    steps[run.index] = { ...s, draft: data };
    try {
      const raw = localStorage.getItem(key);
      const prev = raw && JSON.parse(raw);
      if (
        prev?.batch === run.batch &&
        prev.index === run.index &&
        !prev.feedback
      )
        localStorage.setItem(key, JSON.stringify({ ...run, steps }));
    } catch {
      notify("暂时无法保存本题进度，请完成本题后再退出");
    }
  }
  function submit(
    actual: string,
    ok: boolean,
    help: boolean,
    answer: string,
    evidence?: MatchEvidence[],
  ) {
    if (!run || !s || run.feedback || busy) return;
    const w = run.words.find((x) => x.id === s.id)!;
    const r = { ...run, steps: [...run.steps], events: [...run.events] };
    if (draft.current?.step === s)
      r.steps[r.index] = { ...s, draft: draft.current.data };
    if (s.mode === "match") {
      const list = evidence || [];
      r.match = {
        ok: list.filter((item) => item.ok && !item.retry).length,
        fix: list.filter((item) => item.retry && item.ok).length,
      };
      for (const item of list) {
        const matchWord = run.words.find((x) => x.id === item.id);
        if (matchWord)
          r.events.push(
            record(
              {
                ...s,
                mode: item.textOnly ? "meaning" : "match",
                id: item.id,
                retry: item.retry,
              },
              matchWord,
              item.input,
              item.ok,
              item.assisted ?? help,
              Date.now() - started.current,
              r.date,
            ),
          );
      }
    } else if (
      s.mode !== "story" &&
      !(s.mode === "context" && activity(w)?.kind === "choice")
    ) {
      r.events.push(
        record(
          { ...s, mode: shown ?? shownMode(s, run.words, art) },
          w,
          actual,
          ok,
          help,
          Date.now() - started.current,
          r.date,
        ),
      );
    }
    if (s.test)
      r.unit = [...(r.unit ?? []), { id: w.id, mode: s.mode, ok: ok && !help }];
    if (s.mode === "story" && s.story) {
      if (s.fork) {
        const branch = s.story.fork?.find((x) => x.optionId === actual);
        if (!branch) return;
        r.path = [...(r.path || []), branch.optionId];
        const lines = [
          ...s.story.lines,
          {
            who: "B",
            say: branch.say,
            zh: branch.zh,
            prop: "",
            mode: "read" as const,
          },
        ];
        r.steps.splice(r.index + 1, 0, {
          id: s.id,
          mode: "story",
          story: { ...s.story, lines },
          line: lines.length - 1,
        });
      }
      if (answer)
        r.storyLog = [...(r.storyLog || []), { line: s.line!, ok, help }];
      if (!ok && s.story.lines[s.line!]?.mode === "tiles") {
        const tokens: string[] =
          s.story.lines[s.line!].say.toLowerCase().match(/[a-z]+/g) || [];
        const missing = run.words.filter(
          (x) =>
            tokens.includes(x.word.toLowerCase()) &&
            !actual.toLowerCase().split(" ").includes(x.word.toLowerCase()),
        );
        for (const x of missing)
          r.steps.push({
            mode: "listen",
            id: x.id,
            retry: true,
            reason: "故事听辨回练",
          });
      }
    } else if (answer && (!ok || help))
      r.misses = [...new Set([...(r.misses || []), w.id])];
    if (!answer) {
      r.index++;
      if (r.index === r.steps.length) void sync(r);
      else store(r);
      return;
    }
    if (!s.retry) {
      r.total++;
      if (ok && !help) r.correct++;
      if ((!ok || help) && s.mode !== "match" && s.mode !== "story")
        r.steps.splice(s.test ? r.steps.length : r.index + 3, 0, {
          ...s,
          mode:
            s.mode === "gap" && /^[a-z]{2,12}$/i.test(w.word)
              ? "rebuild"
              : s.mode,
          draft: undefined,
          uid: undefined,
          test: false,
          reason: "错题回练",
          retry: true,
        });
    }
    r.combo = ok && !help ? r.combo + 1 : 0;
    chime(!ok ? "no" : help ? "tick" : "ok");
    if (r.combo > 0 && r.combo % 3 === 0 && !calm()) {
      pop(true);
      window.setTimeout(() => pop(false), 700);
    }
    r.feedback = {
      answer,
      ok,
      help,
      actual,
      skipped: !ok && !actual,
    };
    store(r);
  }
  async function sync(r: Run) {
    if (prefix !== owner || busy) return;
    lock(true);
    notify("正在同步本轮成绩…");
    const pending = { ...r, syncing: true };
    store(pending);
    try {
      await api("folio", {
        batch: r.batch,
        round: r.batch,
        session: r.batch,
        route: "plan",
        events: r.events,
      });
      if (owner !== prefix) return;
      if (JSON.parse(localStorage.getItem(key) || "null")?.batch === r.batch)
        localStorage.removeItem(key);
      finish(true);
      const reward = await api<{ currentDays: number }>("lesson/rewards", {
        day: r.date,
        source: "interactive-lesson",
      }).catch(() => null);
      if (reward?.currentDays) {
        try {
          localStorage.setItem(
            "lesson.streak.days",
            String(reward.currentDays),
          );
          localStorage.setItem("lesson.streak.day", r.date);
        } catch {
          /* 存储不可用时只影响首页打卡展示 */
        }
      }
      notify(
        "成绩已同步" +
          (reward
            ? " · 连续学习 " + reward.currentDays + " 天"
            : " · 打卡未确认"),
      );
    } catch (e) {
      notify("未同步 · " + message(e));
    } finally {
      lock(false);
    }
  }
  async function generate(task: "scene" | "story") {
    if (!run || busy || owner !== prefix) return;
    const serial = ++generation.current,
      requestId = crypto.randomUUID();
    const stale = () =>
      serial !== generation.current || !alive.current || prefix !== owner;
    lock(true);
    notify("正在按本轮表现编排…");
    try {
      const manifest = await api<Manifest>("lesson/scenes");
      const recent = run.words.filter(
        (w) =>
          run.events.some((e) => e.id === w.id) && /^[a-z]+$/i.test(w.word),
      );
      const words = recent.map((w) => ({
        word: w.word.toLowerCase(),
        meaning: w.meaning.slice(0, 80),
        miss: !!run.misses?.includes(w.id),
      }));
      if (task === "story")
        for (const x of run.history ?? []) {
          if (words.length >= 10) break;
          if (
            /^[a-z]+$/i.test(x.word) &&
            !words.some((y) => y.word === x.word.toLowerCase())
          )
            words.push({
              word: x.word.toLowerCase(),
              meaning: x.meaning.slice(0, 80),
              miss: !!run.misses?.includes(x.id),
            });
        }
      if (stale()) return;
      const enabled = manifest.plugins.map((x) => x.id);
      const templates = manifest.templates
        .filter((x) =>
          ["word-picture", "audio-choice", "phonics-lab"].includes(x.id),
        )
        .map((x) => ({
          ...x,
          plugins: x.plugins.filter(
            (id) =>
              enabled.includes(id) && ["image", "listen", "gap"].includes(id),
          ),
        }))
        .filter((x) => x.plugins.length);
      if (
        task === "story" &&
        (!manifest.templates.some((x) => x.id === "story-node") ||
          !enabled.includes("talk") ||
          !enabled.includes("tiles"))
      )
        throw Error("故事或词块插件已停用");
      if (recent.length < 2) throw Error("请先练习两个不同的英文单词");
      if (stale()) return;
      const input =
        task === "story"
          ? {
              words: words.map(({ word, meaning, miss }) => ({
                word,
                zh: meaning,
                miss,
              })),
              previous: localStorage.getItem(key + ".story") || "",
              round: run.batch,
            }
          : {
              words,
              templates,
              plugins: manifest.plugins.filter((p) =>
                templates.some((t) => t.plugins.includes(p.id)),
              ),
              assets: Object.keys(art),
            };
      const res = await api<{ result: Story | Scene; reason?: string }>(
        "ai-service/task",
        { task, input, requestId },
      );
      if (stale()) return;
      if (!res.result) throw Error(res.reason || "AI 暂不可用");
      const data = res.result;
      const extra: Step[] =
        "lines" in data
          ? Array.from({ length: data.lines.length + 1 }, (_, line) => ({
              mode: "story",
              id: recent[0].id,
              story: data,
              line,
            }))
          : fromScene(data, recent, art);
      if ("lines" in data) {
        if (data.fork?.length === 2)
          extra.push({
            mode: "story",
            id: recent[0].id,
            story: data,
            line: data.lines.length,
            fork: true,
          });
        try {
          localStorage.setItem(key + ".story", data.title);
        } catch {}
      } else if (
        extra.length !== data.nodes.reduce((n, x) => n + x.plugins.length, 0)
      )
        throw Error("编排包含不支持的组合");
      if (!extra.length) throw Error("没有适合本轮的题型");
      const steps = [...run.steps];
      steps.splice(run.index + 1, 0, ...extra);
      store({
        ...run,
        steps,
        inserted: true,
        request: requestId,
        resumeId: run.steps[run.index + 1]?.uid,
      });
      notify("已加入下一段练习");
    } catch (e) {
      if (stale()) return;
      store({ ...run, request: requestId, fallback: message(e) });
      notify(message(e) + "，可继续原计划");
    } finally {
      if (!stale()) lock(false);
    }
  }
  useEffect(() => {
    const dialog = document.getElementById("atlas-native-lesson");
    if (!dialog) return;
    const down = (e: PointerEvent) => {
      const target = e.target;
      if (target instanceof Element && target.closest(".lx-go")) chime("tick");
    };
    dialog.addEventListener("pointerdown", down);
    return () => dialog.removeEventListener("pointerdown", down);
  }, []);
  const em = shown ?? (s && run ? shownMode(s, run.words, art) : undefined);

  const f = run?.feedback;
  useEffect(() => {
    if (f)
      main.current
        ?.querySelector<HTMLElement>(".lx-fb-dock")
        ?.scrollIntoView({ block: "nearest" });
  }, [f]);
  const fw = run?.words.find((x) => x.id === s?.id);
  const eligible =
    run?.words
      .filter(
        (w) =>
          !run.guided?.includes(w.word.toLowerCase()) &&
          (run.events.some((e) => e.id === w.id && e.kind !== "初识") ||
            run.history?.some((x) => x.id === w.id)),
      )
      .sort(
        (a, b) =>
          Number(!!run.misses?.includes(b.id)) -
          Number(!!run.misses?.includes(a.id)),
      ) ?? [];
  const context = eligible.find(
    (x) => x.verifiedContext?.sentence && !activity(x),
  );
  const exercise = fw && s?.mode === "context" ? activity(fw) : undefined;
  return (
    <div className="lx-shell">
      {burst && <span className="lx-confetti" aria-hidden="true" />}
      <header>
        <button
          aria-label="关闭"
          onClick={() => {
            stop();
            close();
          }}
        >
          <X />
        </button>
        <div className="lx-crumb">
          <b>拾页英语</b>
          <span>/ {s && em ? labels[em] : "互动学词"}</span>
        </div>
        <progress
          value={run ? Math.min(run.index + 1, run.steps.length) : 0}
          max={run?.steps.length || 1}
        />
        <b>
          {run ? Math.min(run.index + 1, run.steps.length) : 0} /{" "}
          {run?.steps.length ?? 0}
        </b>
      </header>
      <main ref={main}>
        <div className={"lx-stage" + (s ? " lx-mode-" + s.mode : "")}>
          {!run ? (
            busy ? (
              <h2>读取今日计划…</h2>
            ) : (
              <button onClick={load}>刷新计划</button>
            )
          ) : !s ? (
            <>
              <div className="lx-settle-card">
                <span className={"lx-settle-sync " + (saved ? "on" : "off")}>
                  {saved ? "已同步" : "待同步"}
                </span>
                <span className="lx-settle-trophy" aria-hidden="true">
                  <Trophy />
                </span>
                <h1>这组练完了！</h1>
                <p className="lx-settle-score">
                  {run.correct} / {run.total}
                </p>
                <p className="lx-settle-cap">首次独立答对</p>
                <div className="lx-settle-rows">
                  <div>
                    <span>错题回练</span>
                    <b>{run.events.filter((e) => e.retry).length} 题</b>
                  </div>
                  <div>
                    <span>本轮连对</span>
                    <b>{run.combo} 题</b>
                  </div>
                  {run.storyLog?.length ? (
                    <div>
                      <span>故事独立答对</span>
                      <b>
                        {run.storyLog.filter((x) => x.ok && !x.help).length} /{" "}
                        {run.storyLog.length}
                      </b>
                    </div>
                  ) : null}
                  {run.unit?.map((x) => (
                    <div key={x.mode}>
                      <span>检测 · {labels[x.mode]}</span>
                      <b>{x.ok ? "通过" : "需复习"}</b>
                    </div>
                  ))}
                  {run.match && (
                    <>
                      <div>
                        <span>首配正确</span>
                        <b>{run.match.ok} 组</b>
                      </div>
                      <div>
                        <span>配对纠正</span>
                        <b>{run.match.fix} 组</b>
                      </div>
                    </>
                  )}
                </div>
              </div>
              {!saved && !busy && (
                <button onClick={() => sync(run)}>
                  <RefreshCw /> 重试同步
                </button>
              )}
              {!saved && !busy && (
                <button
                  onClick={() => {
                    if (
                      !window.confirm(
                        "保留本轮离线副本并重新读取计划？未同步的成绩不会计入正式记录。",
                      )
                    )
                      return;
                    localStorage.setItem(
                      key + ".backup." + run.batch,
                      JSON.stringify(run),
                    );
                    localStorage.removeItem(key);
                    set(undefined);
                    void load();
                  }}
                >
                  备份未同步记录并重载
                </button>
              )}
              {saved && (
                <button
                  className="lx-go"
                  onClick={() => {
                    set(undefined);
                    finish(false);
                    void load();
                  }}
                >
                  继续下一组
                </button>
              )}
              <button onClick={close}>返回词库</button>
            </>
          ) : (
            <>
              <div className="lx-meta">
                <span className="lx-tag">
                  {(() => {
                    const Icon = (em && modeIcon[em]) || BookOpen;
                    return <Icon />;
                  })()}
                  {s.retry ? "错题回练 · " : ""}
                  {em ? labels[em] : ""}
                </span>
                <small>{s.test ? "单元检测" : s.reason}</small>
                <span className="lx-combo">连对 {run.combo}</span>
              </div>
              <h1 className="lx-title">
                {exercise
                  ? {
                      phrase: "用词块拼出中文",
                      sentence: "拼出对应的英文",
                      reply: "根据对话选择回答",
                      choice: "你想怎么说？",
                      cloze: "补全这句话",
                      letters: "拼出单词",
                    }[exercise.kind]
                  : s.mode === "story" && s.story
                    ? s.story.title
                    : em
                      ? em === "match"
                        ? "把左右两列配成一对"
                        : titles[em]
                      : ""}
              </h1>
              <div className="lx-work">
                <Task
                  key={run.index}
                  step={s}
                  snapshot={snapshot}
                  words={run.words}
                  art={art}
                  locked={!!f}
                  onMode={setShown}
                  next={
                    run.steps[run.index + 1] &&
                    run.steps[run.index + 1].mode !== s.mode
                      ? labels[run.steps[run.index + 1].mode]
                      : undefined
                  }
                  submit={submit}
                />
                {f && (
                  <div className="lx-fb-dock">
                    <section
                      className={f.ok ? "lx-ok" : "lx-no"}
                      aria-live="polite"
                    >
                      <div className="lx-fb-head">
                        {f.ok ? (
                          <CheckCircle />
                        ) : f.skipped ? (
                          <MinusCircle />
                        ) : (
                          <X />
                        )}
                        <b>
                          {f.ok
                            ? f.help
                              ? "借助提示完成"
                              : "答对了"
                            : f.skipped
                              ? "先跳过，稍后再练"
                              : "再记一次"}
                        </b>
                        {f.ok && !f.help && (
                          <span>· 连续答对 {run.combo} 题</span>
                        )}
                      </div>
                      {s.mode === "story" && s.story ? (
                        <div className="lx-fb-answer">
                          <div className="lx-fb-answer-main">
                            <p className="lx-fb-word">
                              {s.story.lines[s.line!]?.say ??
                                s.story.options[0]}
                              <span>正确答案</span>
                            </p>
                          </div>
                          {!f.ok && f.actual && (
                            <p className="lx-fb-picked">
                              你选了 <b>{f.actual}</b>
                            </p>
                          )}
                          <p className="lx-fb-why">
                            {s.story.lines[s.line!]?.zh ?? s.story.why}{" "}
                            {s.line === s.story.lines.length &&
                              s.story.evidence !== undefined &&
                              " · 依据第" + (s.story.evidence + 1) + "句"}
                          </p>
                        </div>
                      ) : s.mode === "match" ? (
                        <div className="lx-fb-answer">
                          <div className="lx-fb-stats">
                            <div>
                              <span>首配正确</span>
                              <b>{run.match?.ok ?? 0} 组</b>
                            </div>
                            <div>
                              <span>配对纠正</span>
                              <b>{run.match?.fix ?? 0} 组</b>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="lx-fb-answer">
                          <div className="lx-fb-answer-main">
                            {fw && art[fw.word.toLowerCase()] && (
                              <div className="lx-fb-art" aria-hidden="true">
                                <Art
                                  asset={fw.word.toLowerCase()}
                                  art={art}
                                  fallback={fw.word}
                                />
                              </div>
                            )}
                            <p className="lx-fb-word">
                              {fw?.word}
                              <span>{fw?.meaning}</span>
                            </p>
                          </div>
                        </div>
                      )}
                      {s.mode !== "match" &&
                        s.mode !== "story" &&
                        (!f.ok ? (
                          <div className="lx-fb-diff">
                            {!f.skipped && (
                              <span>
                                你选了 <b>{f.actual || "（未作答）"}</b>
                              </span>
                            )}
                            <span>
                              目标是 <b>{f.answer}</b>
                            </span>
                          </div>
                        ) : (
                          <p className="lx-fb-why">
                            {f.ok
                              ? f.help
                                ? "借助提示完成，稍后会再练一次。"
                                : fw?.info?.parts?.[0]?.[1]
                                  ? `${fw.word} 的开头是 /${fw.info.parts[0][1].replaceAll("/", "")}/。`
                                  : "保持这个节奏。"
                              : "先跳过这一题，稍后会再练一次。"}
                          </p>
                        ))}
                      <button
                        type="button"
                        className="lx-link"
                        onClick={() => {
                          const w = run.words.find((x) => x.id === s.id);
                          if (w)
                            speak(
                              s.story?.lines[s.line ?? 0]?.say ??
                                exercise?.read ??
                                w.word,
                            );
                        }}
                      >
                        <Volume2 /> 再听一遍
                      </button>
                      {busy && (
                        <button
                          onClick={() => {
                            generation.current++;
                            lock(false);
                            notify("已停止等待，原计划保留");
                          }}
                        >
                          停止等待
                        </button>
                      )}
                      {!busy &&
                        !run.unit &&
                        eligible.length >= 3 &&
                        s.mode !== "story" && (
                          <button
                            className="lx-link"
                            onClick={() => {
                              const tests: Step[] = [
                                { id: eligible[0].id, mode: "recall" },
                                { id: eligible[1].id, mode: "audioMeaning" },
                                { id: eligible[2].id, mode: "reverse" },
                              ];
                              if (context)
                                tests.push({ id: context.id, mode: "context" });
                              const steps = [...run.steps];
                              steps.splice(
                                run.index + 1,
                                0,
                                ...tests.map((x) => ({ ...x, test: true })),
                              );
                              store({ ...run, steps, unit: [] });
                              notify("下一题开始单元检测");
                            }}
                          >
                            单元检测 · 拼写 / 听辨 / 认读
                            {context ? " / 语境" : ""}
                          </button>
                        )}
                      {!run.inserted &&
                        !s.test &&
                        new Set(run.events.map((e) => e.id)).size >= 2 && (
                          <div className="lx-row lx-fb-extra">
                            <button
                              disabled={busy}
                              onClick={() => generate("story")}
                            >
                              {run.history?.length
                                ? "用学过的词读故事"
                                : "生成互动故事"}
                            </button>
                            <button
                              disabled={busy}
                              onClick={() => generate("scene")}
                            >
                              AI 加练
                            </button>
                          </div>
                        )}
                    </section>
                    <button
                      className="lx-go"
                      disabled={busy}
                      onClick={() => {
                        notify("");
                        const next = {
                          ...run,
                          index: run.index + 1,
                          feedback: undefined,
                        };
                        if (next.index === run.steps.length) void sync(next);
                        else store(next);
                      }}
                    >
                      继续
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </main>
      <footer className="lx-foot">
        {note && (
          <p className="lx-note" role="status">
            {note}
          </p>
        )}
      </footer>
    </div>
  );
}
