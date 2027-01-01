export {remoteSpeech,stopRemote} from "./lesson/speech";
export {openLesson} from "./lesson/player";
import { Observatory, type Detail } from "./analytics/observatory";
import { Recall, type RecallModel } from "./vocabulary/recall";
export { setSample } from "./analytics/cloud";
import {
  Ledger,
  Receipt,
  type LedgerPage,
  type ReceiptPage,
} from "./vocabulary/ledger";
import { Report, type ReportPage } from "./analytics/report";
import {
  Preferences,
  Tools,
  type SettingsPage,
  type ToolsPage,
} from "./settings/preferences";
import { StudyView, type Study } from "./study/pages";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { useState, useEffect } from "react";
import { create } from "zustand";
import { MotionConfig } from "motion/react";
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
  X,
  ScrollText,
  Check,
} from "lucide-react";
import { Button } from "./kit/button";
import { Input } from "./kit/input";
import { Badge } from "./kit/badge";
import { Card } from "./kit/card";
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
export type Subject = { name: string; s: string };
export type Paper = { p: string; title: string; s: string; n: number };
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
          <div id="view">
            <div className="inline-wait" role="status">
              正在翻页…
            </div>
          </div>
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
import { WordRoom, Practice, type Plan, type Round } from "./vocabulary/words";
import {
  Dashboard,
  Papers,
  Entries,
  type Desk,
  type Directory,
  type HistoryList,
  type Shelf,
} from "./shell/desk";
import {
  ExamView,
  Score,
  type Exam,
  type Question,
  type Result,
} from "./exam/exam";
import { examStore } from "./exam/exam-store";
import { useSyncExternalStore } from "react";

type Page =
  | { kind: "failure"; message: string }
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
  | RecallModel
  | Detail;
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
export function present(el: HTMLElement, m: Page) {
  // 观测台是全屏页面，必须以 #view 的直接子元素渲染，样式选择器 (#view>.observatory) 才成立。
  const direct = m.kind === "observatory";
  const ready =
    pageRoot &&
    el.querySelector(direct ? ":scope > .observatory" : ":scope > .mount10");
  if (!ready) {
    pageRoot?.unmount();
    pageRoot = undefined;
    if (direct) {
      el.replaceChildren();
      pageRoot = createRoot(el);
    } else {
      const host = document.createElement("div");
      host.className = "mount10";
      el.replaceChildren(host);
      pageRoot = createRoot(host);
    }
  }
  examStore.set(m.kind === "exam" ? m : undefined);
  const node =
    m.kind === "failure" ? (
      <section role="alert">
        <p>{m.message}</p>
        <Button data-a="refresh">重新加载</Button>
        <Button data-a="nav:0">回到学习桌</Button>
      </section>
    ) : m.kind === "observatory" ? (
      <Observatory {...m} />
    ) : m.kind === "recall" ? (
      <Recall {...m} />
    ) : m.kind === "ledger" ? (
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
export { carriage, coupling, constellation } from "./games/effects";

export { mountRoom, leaveRoom } from "./games";
export { train } from "./games/train";
export { release, markup } from "./mount";
export { press } from "./games/press";
export { planner } from "./vocabulary/planner";
