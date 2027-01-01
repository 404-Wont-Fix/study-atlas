import {SoundLab} from "../lesson/lab";
import { course, labels, type Plan as LessonPlan } from "../lesson/course";
import { artwork } from "../lesson/art";
import { useState, useEffect } from "react";
declare const prefix: string;
import { openLesson } from "../lesson/player";
import parse from "html-react-parser";
import { Machine, type Typing } from "./machine";
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Compass,
  Feather,
  Flame,
  Headphones,
  Leaf,
  Target,
  Volume2,
  Orbit,
  Stars,
} from "lucide-react";
import { motion } from "motion/react";
import { Button } from "../kit/button";
import { Badge } from "../kit/badge";
import { Card } from "../kit/card";
import "./words.css";

type Schedule = LessonPlan & {
  new: { target: number; shortfall: number };
  counts: { new: number; review: number; weak: number; context: number };
  estimatedMinutes: number;
  budget: { minutes: number; insufficient: boolean; requiredMinutes: number };
  due: { coreBacklog: number; auxBacklog: number };
  suggestReview: boolean;
};
export type Plan = {
  kind: "words";
  action: string;
  fresh: boolean;
  paused: boolean;
  folio: boolean;
  custom: boolean;
  auto: boolean;
  goal: number;
  review: number;
  done: number;
  old: number;
  day: string;
  summary: {
    total: number;
    due: number;
    fresh: number;
    weak: number;
    plan?: Schedule;
    recent?: { word: string }[];
  };
  engine: string;
  press: string;
};
function readStreak() {
  try {
    const days = Number(localStorage.getItem("lesson.streak.days") || 0),
      day = localStorage.getItem("lesson.streak.day") || "";
    return days > 0 && day ? { days, day } : null;
  } catch {
    return null;
  }
}
function weekIndex() {
  return (new Date().getDay() + 6) % 7;
}
export function WordRoom(m: Plan) {
  const [, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh((v) => v + 1);
    window.addEventListener("lesson-close", update);
    return () => window.removeEventListener("lesson-close", update);
  }, []);
  const s = m.summary,
    p = s.plan,
    reviewOnly = m.goal === 0 || new Date(m.day + "T12:00Z").getUTCDay() === 0,
    doneToday = s.total > 0 && !m.paused && !s.due && !s.fresh,
    streak = readStreak();
  const planned = p?.items && p.settings ? course(p, artwork) : null;
  let resume = 0,
    pending = false;
  try {
    const state = JSON.parse(
      localStorage.getItem(prefix + "nativeLesson.1") || "null",
    );
    if (state?.syncing) pending = true;
    else if (state?.date === m.day && state.steps?.[state.index])
      resume = state.index + 1;
  } catch {
    /* The player handles damaged snapshots. */
  }
  const names = planned?.words.map((w) => w.word.toLowerCase()) ?? [];
  const prop = names.find(
    (name) =>
      Object.hasOwn(artwork, name) && name !== "cat" && name !== "guest",
  );
  const route = [
    ...new Set(planned?.steps.map((item) => labels[item.mode])),
  ].slice(0, 4);
  const active = !!(pending || resume || planned?.steps.length);
  const summary = reviewOnly
    ? "今天只复习"
    : resume
      ? "接着上次练习"
      : planned?.words.length
        ? "练习这组 " + names.length + " 个词"
        : "";

  return (
    <section className="depot5 study10">
      <div className="atlas-desk">
        <div className="atlas-primary">
          <div className="front10 home10">
            <div className="atlas-mascot" aria-hidden="true">
              <img
                src={"data:image/svg+xml," + encodeURIComponent(artwork.cat)}
                alt=""
              />
              {prop ? (
                <img
                  src={
                    "data:image/svg+xml," + encodeURIComponent(artwork[prop])
                  }
                  alt=""
                />
              ) : (
                <BookOpen />
              )}
            </div>
            <div className="home10-body">
              <Badge>
                <Feather /> {m.day}
              </Badge>
              <h2>
                {m.paused
                  ? "接着上次那一页"
                  : pending
                    ? "上次成绩待同步"
                    : summary ||
                      (!s.total
                        ? "从第一张词卡开始"
                        : doneToday
                          ? "今天的词都过完了"
                          : m.fresh
                            ? "翻开今日新词"
                            : s.due
                              ? "到复习时间了"
                              : "重温熟悉的单词")}
              </h2>
              <p>
                {m.paused
                  ? "进度已保存，接着上次的位置练习。"
                  : pending
                    ? "上次的答案已保留，重新同步即可。"
                    : resume
                      ? "从第 " + resume + " 步继续。"
                      : reviewOnly
                        ? active
                          ? "先巩固学过的词。"
                          : "今天没有待复习的词。"
                        : !s.total
                          ? "先添加单词，再开始练习。"
                          : doneToday
                            ? "想多练一会儿的话，可以自主加练。"
                            : route.length
                              ? route.slice(0, 2).join("　→　")
                              : "先复习到期的词，再练习容易出错的部分。"}
              </p>
              <div className="home10-goal">
                <span>{reviewOnly ? "今日已复习" : "今日新词"}</span>
                <b>
                  {reviewOnly ? m.old : m.done}{" "}
                  <small>/ {reviewOnly ? m.old + s.due : m.goal}</small>
                </b>
              </div>
              <div
                className="home10-bar"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={Math.max(1, reviewOnly ? m.old + s.due : m.goal)}
                aria-valuenow={reviewOnly ? m.old : m.done}
              >
                <i
                  style={{
                    width:
                      Math.min(
                        100,
                        (100 * (reviewOnly ? m.old : m.done)) /
                          Math.max(1, reviewOnly ? m.old + s.due : m.goal),
                      ) + "%",
                  }}
                />
              </div>
              {s.due > 0 && (
                <p className="home10-due">
                  <CalendarClock /> 还有 {s.due} 个词到期
                </p>
              )}
              <div className="home10-actions">
                {m.paused ? (
                  <Button size="lg" data-a={m.folio ? "fxResume" : "libResume"}>
                    继续本轮 <ArrowRight />
                  </Button>
                ) : active ? (
                  <Button size="lg" onClick={() => openLesson()}>
                    {pending
                      ? "重试同步"
                      : resume
                        ? "继续第 " + resume + " 步"
                        : "互动学词"}{" "}
                    <ArrowRight />
                  </Button>
                ) : s.total ? (
                  <Button data-a="wcStart" size="lg">
                    {doneToday ? "自主加练" : m.action}
                    <ArrowRight />
                  </Button>
                ) : (
                  <Button size="lg" data-a="wcAdd">
                    添加第一个词
                  </Button>
                )}
              </div>
              <div className="home10-links">
                {m.paused ? (
                  <Button variant="ghost" data-a={m.folio ? "fxEnd" : "libEnd"}>
                    提前结算
                  </Button>
                ) : (
                  s.total && (
                    <>
                      <Button variant="ghost" data-a="nxPlan">
                        按今日计划开始
                      </Button>
                      {p?.suggestReview && (
                        <Button variant="ghost" data-a="nxReviewFirst">
                          先复习积压词
                        </Button>
                      )}
                    </>
                  )
                )}
                {active && !m.paused && (
                  <Button variant="ghost" data-a="wcStart">
                    经典词卡
                  </Button>
                )}
                {(!m.paused || m.folio) && (
                  <Button variant="ghost" data-a="fxPlan">
                    自定路线
                  </Button>
                )}
                {!m.paused && m.custom && (
                  <Button data-a="nxDefault" variant="ghost">
                    默认方案
                  </Button>
                )}
              </div>
            </div>
            {p && (
              <details className="agenda10">
                <summary>
                  今日计划　新词 {p.counts.new} · 复习 {p.counts.review} · 预计{" "}
                  {p.estimatedMinutes} 分钟
                </summary>
                <p>
                  薄弱 {p.counts.weak} · 语境 {p.counts.context} · 预算{" "}
                  {p.budget.minutes} 分钟
                  {p.due.coreBacklog ? " · 核心延后 " + p.due.coreBacklog : ""}
                  {p.due.auxBacklog ? " · 辅助延后 " + p.due.auxBacklog : ""}
                  {p.new.shortfall
                    ? " · 词库缺 " + p.new.shortfall + " 新词"
                    : ""}
                  {p.budget.insufficient
                    ? " · 完整约 " + p.budget.requiredMinutes + " 分钟，超预算"
                    : ""}
                </p>
              </details>
            )}
          </div>
          {streak && (
            <div className="home10-streak">
              <div className="home10-streak-head">
                <b>
                  <Flame /> 连续学习 {streak.days} 天
                </b>
                <small>本周打卡</small>
              </div>
              <div className="home10-week">
                {["一", "二", "三", "四", "五", "六", "日"].map((d, i) => {
                  const today = weekIndex(),
                    on =
                      streak.day === m.day &&
                      i <= today &&
                      i > today - streak.days;
                  return (
                    <span
                      key={d}
                      className={
                        "home10-day" +
                        (on ? " done" : "") +
                        (i === today ? " today" : "")
                      }
                    >
                      <small>{d}</small>
                      <i>{on ? (i === today ? streak.days : "✓") : ""}</i>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <div className="atlas-side">
          {!!route.length && !resume && !pending && !m.paused && (
            <div className="atlas-route">
              <h3>本组练习</h3>
              {route.map((name, i) => (
                <div key={name}>
                  <b>{i + 1}</b>
                  {name}
                </div>
              ))}
            </div>
          )}
          <div className="split">
            <h3>专项练习</h3>
            <Button data-lab="menu" variant="outline">
              <Compass />
              探索全部场景
            </Button>
          </div>
          <div className="home10-routes">
            <SoundLab/>
            <button data-a="nxRoute:due" disabled={m.paused || !s.due}>
              <Headphones />
              <span>
                <b>到期复习</b>
                <small>{s.due} 个待复习词</small>
              </span>
              <ArrowRight />
            </button>
            <button data-a="nxRoute:weak" disabled={m.paused || !s.weak}>
              <Target />
              <span>
                <b>薄弱专项</b>
                <small>{s.weak} 个薄弱词</small>
              </span>
              <ArrowRight />
            </button>
          </div>
        </div>
      </div>
      <div className="excursions">
        <button data-lab="starsDirect">
          <Orbit />
          <span>
            星河连线<small>连接单词和释义</small>
          </span>
          <Stars />
        </button>
        <div className="nlGates">
          <button data-lab="railDirect" className="nlGate">
            <span>
              <small>夜行专列　/　08</small>
              <b>星轨列车</b>句子排序　→
            </span>
            {parse(m.engine)}
          </button>
          <button data-lab="typeDirect" className="nlGate twGate">
            <span>
              <small>拾页通信社</small>
              <b>机械打字机</b>字母拼图　→
            </span>
            {parse(m.press)}
          </button>
        </div>
      </div>
      <div className="lower10">
        <div>
          <h3>{m.paused ? "结束本轮后可切换路线" : "选择一条路线"}</h3>
          {[
            { k: "fresh", t: "初见新词", n: s.fresh, I: Leaf },
            { k: "due", t: "到期复习", n: s.due, I: CalendarClock },
            { k: "weak", t: "薄弱强化", n: s.weak, I: Target },
            { k: "all", t: "自由练习", n: s.total, I: BookOpen },
          ].map(({ k, t, n, I }) => (
            <button
              className="route10"
              key={k}
              disabled={m.paused}
              data-a={"nxRoute:" + k}
            >
              <I />
              {t}
              <strong>{n}</strong>
              <ArrowRight />
            </button>
          ))}
        </div>
        <Card>
          <h3>个人词库 · {s.total} 词</h3>
          <p>
            {s.recent?.length
              ? "最近学过　" + s.recent.map((w) => w.word).join(" · ")
              : "从第一张单词卡开始积累。"}
          </p>
          <div className="row">
            <Button data-a="fxLibrary">打开词库</Button>
            <Button data-a="wcAdd" variant="outline">
              手动加词
            </Button>
            <Button variant="ghost" data-a="wcPrompt">
              复制加词指令
            </Button>
          </div>
          <div className="row">
            <Button variant="ghost" data-a="libSpeak">
              自动读 · {m.auto ? "开" : "关"}
            </Button>
            <Button variant="ghost" data-a="nav:5">
              学习轨迹 ↗
            </Button>
          </div>
        </Card>
      </div>
    </section>
  );
}
type WordCard = {
  i: number;
  word: string;
  meaning: string;
  ipa: string;
  pos: string;
  turned: boolean;
  seen: boolean;
  lead: boolean;
};
type Option = { text: string; state: string };
export type Round = {
  kind: "round";
  round: string;
  index: number;
  title: string;
  progress: number;
  total: number;
  stage: string;
  muted: boolean;
  cards?: WordCard[];
  page: number;
  pages: number;
  read: number;
  all: number;
  detail: string;
  complete: boolean;
  audio: boolean;
  prompt: string;
  choices?: Option[];
  blocked: boolean;
  feedback?: string;
  ok?: boolean;
  extra: string;
  tools: string;
  guess: boolean;
  canFix: boolean;
  next: string;
  machine: Typing | null;
  info: string;
};
const suits = ["♠", "♥", "♣", "♦"];
export function Practice(m: Round) {
  return (
    <div
      className={
        "work4 session10 " + (m.feedback ? (m.ok ? "success4" : "wrong4") : "")
      }
      data-round={m.round}
      data-step={m.index}
    >
      <header className="hud5">
        <details>
          <summary>{m.stage}　⌄</summary>
          <section>
            <b>{m.title}</b>
            <p>{m.info}</p>
          </section>
        </details>
        <div className="bar">
          <i
            style={{ width: (100 * m.progress) / Math.max(m.total, 1) + "%" }}
          />
        </div>
        <small>
          全轮 {m.progress} / {m.total}
        </small>
        <div className="row">
          <button data-a="nxMute">{m.muted ? "音效关" : "音效开"}</button>
          <button data-a="fxPause">暂停</button>
          <button data-a="fxEnd">提前结算</button>
        </div>
      </header>
      {m.cards ? (
        <>
          <div className="dealRoom botanical">
            <div className="stack5">
              <Leaf />
            </div>
            <div className="dealHand">
              {m.cards.map((c, j) => {
                const d = j - ((m.cards?.length || 0) - 1) / 2;
                return (
                  <button
                    key={c.i}
                    data-a={"fxFlip:" + c.i}
                    className={
                      "dealCard " +
                      (c.turned ? "turned " : "") +
                      (c.seen ? "seen4 " : "") +
                      (c.lead ? "lead5" : "")
                    }
                    aria-pressed={c.turned}
                    style={
                      {
                        "--origin": -d,
                        "--angle": d * 5 + "deg",
                        "--lift": d * d * 8 + "px",
                        "--wait": j * 60 + "ms",
                      } as React.CSSProperties
                    }
                  >
                    <span className="drift54">
                      <span className="cardCore">
                        <span className="face4">
                          <em>
                            {String(j + 1 + m.page * 8).padStart(2, "0")}{" "}
                            {suits[j % 4]}
                          </em>
                          <b>{c.word}</b>
                          <small>{c.ipa}</small>
                          <i>{c.seen ? "✓ 已看" : "翻面"}</i>
                        </span>
                        <span className="face4 back4">
                          <em>{suits[j % 4]}</em>
                          <b>{c.meaning}</b>
                          <small>{c.pos}</small>
                          <i>↶ {c.word}</i>
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <footer className="handInfo5">
            <div className="split">
              <b>
                第 {m.page + 1} / {m.pages} 批　已浏览 {m.read} / {m.all}
              </b>
              {m.page > 0 && (
                <button data-a={"fxHand:" + (m.page - 1)}>上一批</button>
              )}
              <div>
                {m.detail ? (
                  <>
                    <button data-a="fxSay">
                      <Volume2 />
                      重听
                    </button>
                    <span className="gloss59">{m.detail}</span>
                  </>
                ) : (
                  <span>轻触卡片翻面，听读并确认词义。</span>
                )}
              </div>
              {m.page + 1 < m.pages && (
                <button data-a={"fxHand:" + (m.page + 1)}>下一批</button>
              )}
              <button
                className="primary"
                data-a="fxCollect"
                disabled={!m.complete}
              >
                确认收牌 →
              </button>
            </div>
          </footer>
        </>
      ) : (
        <>
          {m.choices ? (
            <div className="choice10">
              <div className="cue10">
                {m.audio ? (
                  <>
                    <button data-a="fxListen">
                      <Headphones />
                      收听
                    </button>
                    <button data-a="fxSlow">慢放</button>
                    <small id="soundStatus" />
                  </>
                ) : (
                  <strong>{m.prompt}</strong>
                )}
              </div>
              <div className="options10">
                {m.choices.map(({ text, state }, i) => (
                  <motion.button
                    key={m.index + ":" + i + text}
                    initial={{ y: 18, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: i * 0.045 }}
                    className={"handCard " + state}
                    disabled={!!m.feedback || m.blocked}
                    data-a={"fxPick:" + i}
                  >
                    <em>{suits[i % 4]}</em>
                    <b>{text}</b>
                    <i>{i + 1}</i>
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            m.machine && (
              <Machine
                key={[
                  m.round,
                  m.index,
                  m.machine.word,
                  m.stage,
                  m.machine.locked,
                  m.machine.mask?.join("."),
                ].join(":")}
                m={m.machine}
              />
            )
          )}
          <div className="actions4">
            {m.feedback ? (
              <div className="split">
                <div role="status">
                  <b>{m.feedback}</b>　{m.extra}
                  <span>{parse(m.tools)}</span>
                </div>
                <div className="row">
                  {m.canFix && <button data-a="fxFix">订正</button>}
                  <button className="primary" data-a="fxNext">
                    {m.next} →
                  </button>
                </div>
              </div>
            ) : (
              <div className="split">
                <div className="row">
                  <small>这次作答</small>
                  <button data-a="fxGuess" className={m.guess ? "active" : ""}>
                    {m.guess ? "✓ 猜的" : "猜的"}
                  </button>
                  <button data-a="nxUnknown">想不起来</button>
                  <button data-a="fxSkip">暂时搁置</button>
                </div>
                <div className="row">
                  <small>需要提示</small>
                  {[0, 1, 2, 3, 5].map((id, i) => (
                    <button key={id} className="link" data-a={"fxTool:" + id}>
                      {["字母", "音标", "拼读", "朗读", "跟读"][i]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
