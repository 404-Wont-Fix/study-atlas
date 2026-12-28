import { Paperclip } from "lucide-react";
import { Ledger, Receipt, type LedgerPage, type ReceiptPage } from "./ledger";
import { Report, type ReportPage } from "./report";
import {
  Preferences,
  Tools,
  type SettingsPage,
  type ToolsPage,
} from "./preferences";
import { StudyView, type Study } from "./study";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { useState, useEffect } from "react";
import { create } from "zustand";
import { motion, MotionConfig } from "motion/react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  BookOpen,
  BookMarked,
  History,
  NotebookPen,
  Layers,
  ChartColumn,
  Library,
  Settings2,
  Languages,
  PencilRuler,
  CalendarDays,
  House,
  SunMoon,
  Ellipsis,
  PanelLeft,
  Search,
  RefreshCw,
  Plus,
  ArrowRight,
  Feather,
  Leaf,
  X,
  Bookmark,
  Compass,
  ScrollText,
  Check,
  Stars,
  Trash2,
} from "lucide-react";
import { Button } from "./kit/button";
import { Input } from "./kit/input";
import { Badge } from "./kit/badge";
import { Card } from "./kit/card";
import { Rich } from "./rich";
import "./matsu.css";
import "./studio.css";

const routes = [
  "学习桌",
  "试卷夹",
  "答题记录",
  "错题本",
  "知识点",
  "学习统计",
  "学科档案",
  "系统设置",
  "专注答题",
  "答题结果",
  "记单词",
  "学习工具",
  "学习日历",
];
const icons = [
  House,
  BookMarked,
  History,
  NotebookPen,
  Layers,
  ChartColumn,
  Library,
  Settings2,
  BookOpen,
  ScrollText,
  Languages,
  PencilRuler,
  CalendarDays,
];
const order = [0, 12, 1, 2, 3, 4, 10, 11, 5, 6, 7];
type Subject = { name: string; s: string };
type Paper = { p: string; title: string; s: string; n: number };
type ShellData = {
  page: number;
  mini: boolean;
  subjects: Subject[];
  papers: Paper[];
  sub: string;
  day: string;
};
const usePrefs = create(() => ({
  quiet: localStorage.getItem("atlas.calm") === "yes",
}));
function calm() {
  const quiet = !usePrefs.getState().quiet;
  localStorage.setItem("atlas.calm", quiet ? "yes" : "no");
  usePrefs.setState({ quiet });
  document.documentElement.classList.toggle("calm", quiet);
}
document.documentElement.classList.toggle("calm", usePrefs.getState().quiet);
function Logo() {
  return (
    <div className="seal">
      <span>
        <BookOpen />
        <Feather />
      </span>
      <b>拾页</b>
    </div>
  );
}
function Gallery() {
  const [draft, set] = useState("Where the pages turn.");
  return (
    <div className="gallery">
      <Logo />
      <h1>纸上试印</h1>
      <Card>
        <Badge>新词 · 01</Badge>
        <h2>{draft || "…"}</h2>
        <Input value={draft} onChange={(e) => set(e.target.value)} />
        <div className="row">
          <Button>
            <Check />
            确认
          </Button>
          <Button variant="outline">再试一次</Button>
          <Button variant="destructive">删除</Button>
          <Button
            variant="ghost"
            onClick={() => document.documentElement.classList.toggle("dark")}
          >
            <SunMoon />
            昼夜
          </Button>
        </div>
      </Card>
    </div>
  );
}
function SearchBox({ subjects, papers }: ShellData) {
  const [open, toggle] = useState(false),
    [q, set] = useState(""),
    [at, select] = useState(0);
  const list = [
    ...order.map((n) => [routes[n], "nav:" + n, "页面"]),
    ...subjects.map((s, i) => [s.name, "subject:" + i, "学科"]),
    ...papers.map((p) => [p.title, "start:" + p.p, p.p]),
  ]
    .filter(([s, , id]) =>
      (s + id).toLowerCase().includes(q.trim().toLowerCase()),
    )
    .slice(0, 40);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open],.work4,.exam,.observatory")
      ) {
        e.preventDefault();
        set("");
        select(0);
        toggle((v) => !v);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(v) => {
        set("");
        select(0);
        toggle(v);
      }}
    >
      <Dialog.Trigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label="查找"
          title="快速查找 Ctrl / ⌘ K"
        >
          <Search />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content className="finder" aria-describedby={undefined}>
          <Dialog.Title>查找学科、试卷或页面</Dialog.Title>
          <Dialog.Close aria-label="关闭">
            <X />
          </Dialog.Close>
          <Input
            autoFocus
            placeholder="输入关键词或卷号"
            value={q}
            onChange={(e) => {
              set(e.target.value);
              select(0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Enter")
                document.getElementById("match" + at)?.click();
              if (list.length && ["ArrowUp", "ArrowDown"].includes(e.key)) {
                e.preventDefault();
                const j =
                  (at + (e.key === "ArrowUp" ? -1 : 1) + list.length) %
                  list.length;
                select(j);
                document
                  .getElementById("match" + j)
                  ?.scrollIntoView({ block: "nearest" });
              }
            }}
          />
          <section>
            {list.map(([s, a, id], i) => (
              <Button
                key={a}
                id={"match" + i}
                variant={i === at ? "secondary" : "ghost"}
                data-a={a}
                onClick={() => setTimeout(() => toggle(false), 0)}
              >
                {s}
                <small>{id}</small>
              </Button>
            ))}
            {!list.length && <p>查无记录</p>}
          </section>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
function Shell(m: ShellData) {
  const p = m.page,
    active = p === 8 ? 1 : p === 9 ? 2 : p,
    scoped = [3, 4, 6].includes(p) && m.sub,
    quiet = usePrefs((s) => s.quiet);
  function nav(i: number) {
    const I = icons[i];
    return (
      <button
        type="button"
        key={i}
        title={routes[i]}
        aria-label={routes[i]}
        aria-current={active === i ? "page" : undefined}
        data-a={"nav:" + i}
        className={active === i ? "here" : ""}
      >
        <I />
        <span>{routes[i]}</span>
      </button>
    );
  }
  return (
    <>
      <div className={"studio screen" + p + (m.mini ? " mini" : "")}>
        <aside className="indexRail">
          <Logo />
          <button
            className="fold"
            data-a="fold"
            aria-label={m.mini ? "展开目录" : "收起目录"}
            aria-expanded={!m.mini}
          >
            <PanelLeft />
          </button>
          <nav>{order.map(nav)}</nav>
          <button className="shade" data-a="theme" title="切换主题">
            <SunMoon />
            <span>切换主题</span>
          </button>
        </aside>
        <div className="workspace" key={workspaceVersion}>
          <header className="deskHead">
            <h1>{routes[p]}</h1>
            <div className="row">
              {scoped && (
                <Button data-a="catalog" variant="ghost">
                  学科目录
                </Button>
              )}
              {(scoped || [1, 2].includes(p)) && (
                <select aria-label="切换学科" id="sub" defaultValue={m.sub}>
                  <option value="">全部学科</option>
                  {m.subjects.map((s) => (
                    <option key={s.s} value={s.s}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}
              {p === 0 && (
                <Button data-a="nav:12" variant="outline">
                  <CalendarDays />
                  {m.day}
                </Button>
              )}
              {[0, 6].includes(p) && (
                <Button
                  data-a="newSubject"
                  title="新建学科"
                  aria-label="新建学科"
                  variant="outline"
                >
                  <Plus />
                  <span>新建学科</span>
                </Button>
              )}
              {p !== 8 && <SearchBox {...m} />}
              {p !== 7 && (
                <Button
                  size="icon"
                  variant="outline"
                  data-a="refresh"
                  aria-label="刷新"
                >
                  <RefreshCw />
                </Button>
              )}
            </div>
          </header>
          <div id="tools">
            {p === 7 && (
              <div className="settingsTabs">
                <Button onClick={calm} variant={quiet ? "default" : "outline"}>
                  减少动效 · {quiet ? "开" : "关"}
                </Button>
                {[
                  ["偏好", "p-preferences"],
                  ["连接", "p-ticket"],
                  ["语音", "studio6"],
                  ["智能学习", "aiGate"],
                  ["AI 接入", "aiBox"],
                  ["备份", "p-storage"],
                ].map(([s, c]) => (
                  <Button
                    variant="ghost"
                    key={c}
                    onClick={() =>
                      document.querySelector(".prefs ." + c)?.scrollIntoView({
                        behavior: quiet ? "instant" : "smooth",
                      })
                    }
                  >
                    {s}
                  </Button>
                ))}
              </div>
            )}
          </div>
          <div id="view" />
          <div id="turn" />
        </div>
      </div>
      <nav className="mobileTabs" aria-label="主导航">
        {[0, 1, 10, 5].map(nav)}
        <button data-a="more" aria-label="更多">
          <Ellipsis />
          <span>更多</span>
        </button>
      </nav>
    </>
  );
}
let shellRoot: Root | undefined,
  pageRoot: Root | undefined,
  shellHost: HTMLElement | undefined;
function display(el: HTMLElement, content: React.ReactNode) {
  pageRoot?.unmount();
  pageRoot = undefined;
  if (shellRoot && shellHost !== el) {
    shellRoot.unmount();
    shellRoot = undefined;
  }
  if (!shellRoot) {
    shellHost = el;
    shellRoot = createRoot(el);
  }
  flushSync(() =>
    shellRoot!.render(
      <>
        {content}
        <div className="texture" />
      </>,
    ),
  );
}
let workspaceVersion = 0;
export function shell(el: HTMLElement, m: ShellData) {
  workspaceVersion++;
  display(el, <Shell {...m} />);
}
export function connect(
  el: HTMLElement,
  url: string,
  message: string,
  saved: boolean,
) {
  display(
    el,
    location.hash === "#kit" ? (
      <Gallery />
    ) : (
      <div className="connect10">
        <Card>
          <Logo />
          <h1>打开你的学习手册</h1>
          <form id="connect">
            <label>
              API URL
              <Input
                id="source"
                type="url"
                autoComplete="off"
                required
                defaultValue={url}
              />
            </label>
            <label>
              应用 Token
              <Input
                id="pass"
                type="password"
                autoComplete="off"
                required
                placeholder="sy1_ 开头的拾页 Token"
              />
            </label>
            <small id="hint">{message}</small>
            <Button className="primary">
              验证并保存 <ArrowRight />
            </Button>
            <small>仅在自己的设备保存。请勿填写 Cloudflare API Token。</small>
            {saved && (
              <>
                <Button type="button" variant="outline" data-a="retry">
                  返回已保存的连接
                </Button>
                <Button type="button" variant="ghost" data-a="logout">
                  清除本机连接
                </Button>
              </>
            )}
            <a href="/ai/">AI 使用目录 ↗</a>
          </form>
        </Card>
      </div>
    ),
  );
}
import { WordRoom, Practice, type Plan, type Round } from "./words";
type Desk = {
  kind: "desk";
  next?: Paper;
  done?: number;
  subject: string;
  english: boolean;
  drafts: number;
  subjects: (Subject & { pending: number; index: number })[];
  slip: Slip | null;
  history: { id: string; title: string; note: string; score: string }[];
};
type Shelf = {
  kind: "shelf";
  total: number;
  rows: (Paper & {
    stamp: string;
    score: number;
    subject: string;
    index: number;
    type: string;
    times: number;
    done?: number;
    pending: boolean;
    note: string;
    v: number;
  })[];
};
type Directory = {
  kind: "directory";
  mode: number;
  rows: { name: string; caption: string; index: number }[];
};
type HistoryList = {
  kind: "log";
  rows: { id: string; title: string; note: string; grade: string }[];
};
function CompassRose() {
  return (
    <svg className="rose10" viewBox="-160 -160 320 320" aria-hidden="true">
      <circle r="145" fill="#c19b5a" stroke="#704923" strokeWidth="5" />
      <circle r="136" fill="#fff1c9" stroke="#885f32" strokeWidth="3" />
      {Array.from({ length: 72 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${i * 5})`}
          d={"M0 -131v" + (i % 3 ? 6 : 13)}
          stroke="#8c703d"
          strokeWidth={i % 3 ? 1 : 3}
        />
      ))}
      {[115, 84, 54, 32].map((r) => (
        <circle
          key={r}
          r={r}
          fill="none"
          stroke="#967139"
          strokeDasharray={r === 84 ? "2 3" : ""}
        />
      ))}
      {["N", "E", "S", "W"].map((s, i) => (
        <text
          key={s}
          textAnchor="middle"
          transform={`rotate(${i * 90})`}
          y="-91"
          fontSize="23"
          fill="#865134"
        >
          {s}
        </text>
      ))}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => (
        <g key={a} transform={`rotate(${a}) scale(${i % 2 ? 0.72 : 1})`}>
          <path d="M0-85L17-17 0 0-17-17Z" fill="#c3ac76" stroke="#86572b" />
          <path d="M0-85L17-17 0 0Z" fill="#725937" />
        </g>
      ))}
      <g className="needle">
        <path
          d="M0-107L15 0 0 107-15 0Z"
          fill="#566b59"
          stroke="#543918"
          strokeWidth="2"
        />
        <path d="M0-107L15 0H-15Z" fill="#c05023" />
        <path d="M0-107L-15 0 0 107Z" fill="#fff" opacity=".35" />
      </g>
      <circle r="11" fill="#f2c45e" stroke="#704923" strokeWidth="5" />
    </svg>
  );
}
function Dashboard(m: Desk) {
  const p = m.next;
  return (
    <div className="desk10">
      <section className="today10 daySheet">
        <div className="todayCopy">
          <Badge>
            {m.done != null ? "继续上次练习" : "今日学习"}　·　
            {m.subject || "自由计划"}
          </Badge>
          <h2>{p?.title || "今天，想学点什么？"}</h2>
          <p>
            {p
              ? m.done != null
                ? "已答 " + m.done + " / " + p.n + " 题"
                : "共 " + p.n + " 道题，进度自动保存"
              : "在出卷便笺里选好范围，复制指令给 AI。"}
          </p>
          <div className="row">
            <Button size="lg" data-a={p ? "start:" + p.p : "refresh"}>
              {p ? (m.done != null ? "继续答题" : "开始答题") : "查收试卷"}
              <ArrowRight />
            </Button>
            {m.english && (
              <Button size="lg" variant="outline" data-a="nav:10">
                <Languages />
                记单词
              </Button>
            )}
          </div>
        </div>
        <button
          className="map10"
          title="查看学习轨迹"
          aria-label="查看学习轨迹"
          data-a="nav:5"
        >
          <CompassRose />
        </button>
      </section>
      <section className="shelf10">
        <div className="split">
          <h2>我的书架</h2>
          <Button variant="ghost" data-a="nav:6">
            学科档案 ↗
          </Button>
        </div>
        <div className="volumes">
          {m.subjects.map((s) => (
            <button key={s.s} data-a={"subject:" + s.index}>
              <Bookmark />
              <strong>{s.name}</strong>
              <small>{s.pending ? s.pending + " 份待完成" : "暂无待办"}</small>
            </button>
          ))}
          {!m.subjects.length && (
            <Button data-a="newSubject">创建第一门学科</Button>
          )}
        </div>
        <div className="split">
          <h2>最近交卷</h2>
          <div className="row">
            <Button variant="ghost" data-a="draftlist">
              草稿 · {m.drafts}
            </Button>
            <Button variant="ghost" data-a="nav:2">
              全部记录 ↗
            </Button>
          </div>
        </div>
        <div className="records10">
          {m.history.length ? (
            m.history.map((x) => (
              <div key={x.id} className="split line">
                <div>
                  <b>{x.title}</b>
                  <br />
                  <small>{x.note}</small>
                </div>
                <div className="row">
                  <b>{x.score}</b>
                  <Button variant="outline" data-a={"result:" + x.id}>
                    查看结果
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <p>交卷后可从这里回看每题解析。</p>
          )}
        </div>
      </section>
      {m.slip && (
        <div className="slip10">
          <Note {...m.slip} />
        </div>
      )}
    </div>
  );
}
function Papers(m: Shelf) {
  return (
    <div className="papers10">
      <div className="split">
        <strong>{m.total} 份试卷</strong>
        <div className="row">
          <Button variant="outline" data-lab="exam">
            专项复测
          </Button>
          <Button data-lab="handoff7">请 GPT 出卷</Button>
        </div>
      </div>
      {m.rows.map((p) => (
        <Card key={p.p}>
          <div className="split">
            <Badge>{p.subject}</Badge>
            <small>
              {p.p}　v{p.v} · {p.stamp}
            </small>
          </div>
          <h2>{p.title}</h2>
          <p>
            {p.type} · {p.n} 题 · {p.score} 分
          </p>
          {p.note && (
            <details>
              <summary>试卷说明</summary>
              <Rich value={p.note} />
            </details>
          )}
          {p.done != null && <progress max={p.n} value={p.done} />}
          <div className="split">
            <small>
              {p.pending
                ? "等待重试"
                : p.done != null
                  ? "已答 " + p.done + " / " + p.n
                  : p.times
                    ? "已完成 " + p.times + " 次"
                    : "待完成"}
            </small>
            <div className="row">
              <Button
                variant="ghost"
                size="icon"
                aria-label="删除试卷"
                data-a={"remove:" + p.index}
              >
                <Trash2 />
              </Button>
              {!!p.times && (
                <Button variant="outline" data-a={"past:" + p.p}>
                  历史
                </Button>
              )}
              <Button data-a={"start:" + p.p}>
                {p.done != null
                  ? "继续答题"
                  : p.times
                    ? "再做一次"
                    : "开始答题"}
                <ArrowRight />
              </Button>
            </div>
          </div>
        </Card>
      ))}
      {!m.rows.length && <p>没有匹配的试卷</p>}
    </div>
  );
}
function Entries(m: Directory | HistoryList) {
  if (m.kind === "log")
    return (
      <div className="log10">
        {m.rows.map((r) => (
          <button key={r.id} data-a={"result:" + r.id}>
            <History />
            <span>
              {r.title}
              <small>{r.note}</small>
            </span>
            <b>{r.grade}</b>
            <ArrowRight />
          </button>
        ))}
        {!m.rows.length && <p>尚无符合条件的交卷记录。</p>}
      </div>
    );
  return (
    <div className="files10">
      {m.rows.map((r) => (
        <section key={r.index}>
          <button data-a={"openSubject:" + r.index}>
            <BookMarked />
            <span>
              {r.name}
              <small>{r.caption}</small>
            </span>
            <ArrowRight />
          </button>
          {m.mode === 6 && (
            <Button
              variant="ghost"
              aria-label="删除学科"
              data-a={"removeSubject:" + r.index}
            >
              <Trash2 />
            </Button>
          )}
        </section>
      ))}
      {!m.rows.length && <Button data-a="newSubject">创建学科</Button>}
    </div>
  );
}
import { ExamView, Score, type Exam, type Question, type Result } from "./exam";
import { examStore } from "./exam-store";
import { useSyncExternalStore } from "react";
type Legacy = { kind: "legacy"; html: string; page?: number | string };
type Page =
  | Desk
  | Shelf
  | Directory
  | HistoryList
  | Plan
  | Round
  | Exam
  | Result
  | Study
  | SettingsPage
  | ToolsPage
  | LedgerPage
  | ReceiptPage
  | ReportPage
  | Legacy;
function Frame({ children }: { children: React.ReactNode }) {
  const quiet = usePrefs((s) => s.quiet);
  return (
    <MotionConfig reducedMotion={quiet ? "always" : "user"}>
      {children}
    </MotionConfig>
  );
}
function ExamHost() {
  const model = useSyncExternalStore(
    examStore.subscribe,
    examStore.get,
    examStore.get,
  );
  return model ? <ExamView model={model} /> : null;
}
const legacyPages = new Set<string>();
export function legacyPageNames(): string[] {
  return [...legacyPages];
}
export function replaceItem(q: Question) {
  examStore.patch(q);
  if (pageRoot) {
    flushSync(() =>
      pageRoot!.render(
        <Frame>
          <ExamHost />
        </Frame>,
      ),
    );
  }
}
export function presentLegacy(
  el: HTMLElement,
  html: string,
  page?: number | string,
) {
  legacyPages.add(String(page ?? "unknown"));
  (window as Window & { __atlasLegacy?: string[] }).__atlasLegacy = [
    ...legacyPages,
  ];
  pageRoot?.unmount();
  pageRoot = undefined;
  el.innerHTML = html;
}
export function present(el: HTMLElement, m: Page) {
  if (m.kind === "legacy") {
    presentLegacy(el, m.html, m.page);
    return;
  }
  if (!pageRoot || !el.querySelector(":scope > .mount10")) {
    pageRoot?.unmount();
    const host = document.createElement("div");
    host.className = "mount10";
    el.replaceChildren(host);
    pageRoot = createRoot(host);
  }
  examStore.set(m.kind === "exam" ? m : undefined);
  const node =
    m.kind === "ledger" ? (
      <Ledger {...m} />
    ) : m.kind === "receipt" ? (
      <Receipt {...m} />
    ) : m.kind === "report" ? (
      <Report key={m.chapter + ":" + m.scope + ":" + m.span} {...m} />
    ) : m.kind === "exam" ? (
      <ExamHost />
    ) : m.kind === "preferences" ? (
      <Preferences {...m} />
    ) : m.kind === "tools" ? (
      <Tools {...m} />
    ) : m.kind === "calendar" ||
      m.kind === "course" ||
      m.kind === "mistakes" ||
      m.kind === "mastery" ? (
      <StudyView {...m} />
    ) : m.kind === "result" ? (
      <Score {...m} />
    ) : m.kind === "desk" ? (
      <Dashboard {...m} />
    ) : m.kind === "shelf" ? (
      <Papers {...m} />
    ) : m.kind === "words" ? (
      <WordRoom {...m} />
    ) : m.kind === "round" ? (
      <Practice {...m} />
    ) : (
      <Entries {...m} />
    );
  flushSync(() => pageRoot!.render(<Frame>{node}</Frame>));
}
export { carriage, coupling, constellation } from "./scenes";

type Slip = {
  subjects: { name: string; s: string }[];
  sub: string;
  kind: string;
  num: string;
  count: string;
  text: string;
  http: boolean;
  help: string;
};
function Note(m: Slip) {
  return (
    <section className="slip">
      <Paperclip className="clip" color="#b04320" />
      <small className="mono">REQUEST　/　01</small>
      <h2>出卷便笺</h2>
      <div className="routePick" role="group" aria-label="AI 连接方式">
        <button data-a="route:plugin" aria-pressed={!m.http}>
          Cloudflare 插件
        </button>
        <button data-a="route:http" aria-pressed={m.http}>
          API 直连
        </button>
      </div>
      <label>
        学科{" "}
        <select id="reqSub" defaultValue={m.sub}>
          {m.subjects.map((x) => (
            <option key={x.s} value={x.s}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        训练方向{" "}
        <select id="reqKind" defaultValue={m.kind}>
          {[
            "综合复习",
            "填空练习",
            "混合题型",
            "专项强化",
            "错题复测",
            "阶段测验",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label>
        数量{" "}
        <span className="row">
          <select id="reqNum" aria-label="套数" defaultValue={m.num}>
            {[1, 2, 3, 4, 5].map((x) => (
              <option key={x} value={x}>
                {x} 套
              </option>
            ))}
          </select>
          <select id="reqCount" aria-label="每套题量" defaultValue={m.count}>
            {[5, 8, 10, 15, 20, 30, 50, 80, 100, 150, 200, 300, 400].map(
              (x) => (
                <option key={x} value={x}>
                  {x} 题 / 套
                </option>
              ),
            )}
          </select>
        </span>
      </label>
      <textarea
        id="scope"
        rows={2}
        maxLength={1200}
        placeholder="补充范围，例如只考前两课，不加新词"
        defaultValue={m.text}
      />
      <Button data-a="request" className="primary">
        复制出卷指令
      </Button>
      <small id="slipHelp">{m.help}</small>
    </section>
  );
}
