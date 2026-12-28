import { WordDesk, type Words } from "./Words";
import { useState, useEffect, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { create } from "zustand";
import { cva } from "class-variance-authority";
import {
  BookOpen,
  BookMarked,
  History,
  CalendarDays,
  NotebookPen,
  Layers,
  ChartSpline,
  Settings2,
  Library,
  Languages,
  PencilRuler,
  House,
  SunMoon,
  Search,
  Ellipsis,
  PanelLeft,
  RefreshCw,
  Plus,
  ArrowRight,
  Feather,
  X,
  VolumeX,
  Flower2,
  FileText,
} from "lucide-react";
import { Valley } from "./Valley";
import "./paper.css";

const labels = [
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
  ChartSpline,
  Library,
  Settings2,
  BookOpen,
  FileText,
  Languages,
  PencilRuler,
  CalendarDays,
];
const order = [0, 12, 1, 2, 3, 4, 10, 11, 5, 6, 7];
type Subject = { name: string; s: string; pending: number; total: number };
type Paper = { p: string; title: string; n: number; s: string };
type Model = {
  page: number;
  mini: boolean;
  sub: string;
  subjects: Subject[];
  papers: Paper[];
  marked: boolean;
};
const ui = create(() => ({
  quiet: localStorage.getItem("desk.quiet") === "1",
  open: false,
}));
function applyQuiet() {
  document.documentElement.classList.toggle("quiet", ui.getState().quiet);
}
applyQuiet();
function quiet() {
  const quiet = !ui.getState().quiet;
  ui.setState({ quiet });
  localStorage.setItem("desk.quiet", quiet ? "1" : "0");
  applyQuiet();
}
const variants = cva("mButton inline-flex items-center justify-center", {
  variants: { variant: { solid: "mSolid", plain: "mPlain", bare: "mBare" } },
  defaultVariants: { variant: "plain" },
});
function Button({
  variant,
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: "solid" | "plain" | "bare" }) {
  return (
    <button
      type="button"
      className={variants({ variant, className })}
      {...props}
    />
  );
}
function Palette({ subjects, papers }: Model) {
  const open = ui((s) => s.open);
  const [q, set] = useState(""),
    [at, index] = useState(0);
  const entries = [
    ...order.map((i) => [labels[i], "nav:" + i, "页面"]),
    ...subjects.map((s, i) => [s.name, "subject:" + i, "学科"]),
    ...papers.map((p) => [p.title, "start:" + p.p, p.p]),
  ];
  const list = entries
    .filter(([name, , code]) =>
      (name + code).toLowerCase().includes(q.trim().toLowerCase()),
    )
    .slice(0, 50);
  function toggle(open: boolean) {
    set("");
    index(0);
    ui.setState({ open });
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open],.work4,.exam,.labMask")
      ) {
        e.preventDefault();
        toggle(!ui.getState().open);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <Dialog.Root open={open} onOpenChange={toggle}>
      <Dialog.Trigger asChild>
        <Button aria-label="快速查找" title="快速查找 Ctrl + K">
          <Search />
          <kbd>{/Mac/.test(navigator.platform) ? "⌘ K" : "Ctrl K"}</kbd>
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="finderShade" />
        <Dialog.Content className="finder" aria-describedby={undefined}>
          <Dialog.Title>前往学科、试卷或页面</Dialog.Title>
          <Dialog.Close aria-label="关闭">
            <X />
          </Dialog.Close>
          <input
            autoFocus
            placeholder="输入名称或卷号…"
            value={q}
            onChange={(e) => {
              set(e.target.value);
              index(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing)
                document.getElementById("hit" + at)?.click();
              if (["ArrowUp", "ArrowDown"].includes(e.key) && list.length) {
                e.preventDefault();
                const next =
                  (at + (e.key === "ArrowUp" ? -1 : 1) + list.length) %
                  list.length;
                index(next);
                document
                  .getElementById("hit" + next)
                  ?.scrollIntoView({ block: "nearest" });
              }
            }}
          />
          <div>
            {list.map(([name, a, code], i) => (
              <button
                key={a}
                id={"hit" + i}
                data-a={a}
                className={i === at ? "current" : ""}
                onClick={() => setTimeout(() => toggle(false), 0)}
              >
                {name}
                <small>{code}</small>
              </button>
            ))}
            {!list.length && <p>未找到相符内容，换个关键词试试。</p>}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
function Shell(m: Model) {
  const { page: p, mini, sub } = m,
    active = p === 8 ? 1 : p === 9 ? 2 : p;
  const isQuiet = ui((s) => s.quiet);
  function item(i: number) {
    const Icon = icons[i];
    return (
      <button
        key={i}
        data-a={"nav:" + i}
        aria-label={labels[i]}
        aria-current={i === active ? "page" : undefined}
        title={labels[i]}
        className={i === active ? "here" : ""}
      >
        <Icon />
        <span>{labels[i]}</span>
      </button>
    );
  }
  const scoped = [3, 4, 6].includes(p) && sub;
  return (
    <>
      <div className={"studio screen" + p + (mini ? " mini" : "")}>
        <aside className="indexRail">
          <div className="logo9">
            <Feather />
            <strong>
              拾页<small>Study Atlas</small>
            </strong>
          </div>
          <button
            className="fold"
            data-a="fold"
            aria-label={mini ? "展开目录" : "收起目录"}
            aria-expanded={!mini}
          >
            <PanelLeft />
          </button>
          <nav>{order.map(item)}</nav>
          <button className="shade" data-a="theme" aria-label="切换主题">
            <SunMoon />
            <span>切换主题</span>
          </button>
        </aside>
        <div className="workspace">
          <header className="deskHead">
            <div className="row">
              <h1>{labels[p]}</h1>
              {p === 0 && (
                <small className="date9">
                  {new Date().toLocaleDateString("zh-CN", {
                    timeZone: "Asia/Shanghai",
                    month: "long",
                    day: "numeric",
                    weekday: "long",
                  })}
                </small>
              )}
            </div>
            <div className="row">
              {scoped && <Button data-a="catalog">← 学科目录</Button>}
              {([1, 2, 5].includes(p) || scoped) && (
                <select id="sub" defaultValue={sub} aria-label="切换学科">
                  <option value="">全部学科</option>
                  {m.subjects.map((s) => (
                    <option key={s.s} value={s.s}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}
              {[0, 6].includes(p) && (
                <Button data-a="newSubject" aria-label="新建学科">
                  <Plus />
                  <span>新建学科</span>
                </Button>
              )}
              {p === 0 && (
                <Button data-a="nav:12">
                  <CalendarDays />
                  {m.marked ? "今日已签" : "今日打卡"}
                </Button>
              )}
              {p !== 8 && <Palette {...m} />}
              <Button
                className="quietBtn"
                onClick={quiet}
                aria-pressed={isQuiet}
                title="减少动效"
                aria-label="减少动效"
              >
                {isQuiet ? <VolumeX /> : <Flower2 />}
              </Button>
              {p !== 7 && (
                <Button data-a="refresh" aria-label="刷新">
                  <RefreshCw />
                </Button>
              )}
            </div>
          </header>
          <div id="tools">{p === 7 && <SettingsIndex />}</div>
          <div id="view" />
          <div id="turn" />
        </div>
      </div>
      <nav className="mobileTabs" aria-label="主导航">
        {[0, 1, 10, 5].map(item)}
        <button data-a="more" aria-label="更多">
          <Ellipsis />
          <span>更多</span>
        </button>
      </nav>
    </>
  );
}
type Desk = {
  p?: Paper;
  done?: number;
  name: string;
  drafts: number;
  english: boolean;
  subjects: Subject[];
  offset: number;
  slip: string;
  history: string;
};
function Home({
  p,
  done,
  name,
  drafts,
  english,
  subjects,
  offset,
  slip,
  history,
}: Desk) {
  return (
    <div className="homeGrid desk9">
      <section className="daySheet vista">
        <Valley interactive />
        <div className="intro9">
          <small>
            {done != null ? "接着上次的进度" : "下一份练习"}　 /　
            {p ? name : "学习计划"}
          </small>
          <h2>{p?.title || "今天，从一页新练习开始"}</h2>
          <p>
            {p
              ? done != null
                ? "已答 " + done + " / " + p.n + " 题"
                : p.n + " 道题，准备好就出发。"
              : "用出卷便笺选定范围，让 AI 为你出题。"}
          </p>
          <div className="flex flex-wrap">
            <Button variant="solid" data-a={p ? "start:" + p.p : "refresh"}>
              {p ? (done != null ? "继续答题" : "开始答题") : "查收试卷"}
              <ArrowRight />
            </Button>
            {english && (
              <Button className="warmup" data-lab="menu">
                单词热身
              </Button>
            )}
          </div>
        </div>
      </section>
      <main>
        <div className="split">
          <h3>我的学科</h3>
          <Button variant="bare" data-a="nav:6">
            管理档案 ↗
          </Button>
        </div>
        <div className="books9">
          {subjects.map((s, i) => (
            <button key={s.s} data-a={"subject:" + (offset + i)}>
              <BookOpen />
              <b>{s.name}</b>
              <small>
                {s.pending
                  ? s.pending + " 套待完成"
                  : s.total
                    ? "全部完成"
                    : "暂无试卷"}
              </small>
            </button>
          ))}
          {!subjects.length && (
            <Button data-a="newSubject">创建第一门学科</Button>
          )}
        </div>
        <div className="split">
          <h3>最近交卷</h3>
          <div>
            <Button variant="bare" data-a="draftlist">
              草稿 · {drafts}
            </Button>
            <Button variant="bare" data-a="nav:2">
              全部记录 ↗
            </Button>
          </div>
        </div>
        <div className="log9" dangerouslySetInnerHTML={{ __html: history }} />
      </main>
      {slip && (
        <div className="request9" dangerouslySetInnerHTML={{ __html: slip }} />
      )}
    </div>
  );
}
let app: Root | undefined, desk: Root | undefined;
function mount(el: HTMLElement, node: React.ReactNode) {
  desk?.unmount();
  desk = undefined;
  app?.unmount();
  ui.setState({ open: false });
  app = createRoot(el);
  flushSync(() => app!.render(node));
}
export function shell(el: HTMLElement, m: Model) {
  mount(el, <Shell {...m} />);
}
export function home(el: HTMLElement, m: Desk) {
  desk = createRoot(el);
  flushSync(() => desk!.render(<Home {...m} />));
}
export function connect(
  el: HTMLElement,
  base: string,
  msg: string,
  saved: boolean,
) {
  mount(
    el,
    <div className="entry9">
      <section>
        <div>
          <Feather /> 拾页 · Study Atlas
          <Valley />
        </div>
        <form id="connect">
          <h2>连接学习数据</h2>
          <p>验证后保存在本机，下次自动连接。</p>
          <label>
            API URL
            <input
              id="source"
              required
              type="url"
              defaultValue={base}
              autoComplete="off"
            />
          </label>
          <label>
            应用 Token
            <input
              id="pass"
              required
              type="password"
              autoComplete="off"
              placeholder="sy1_ 开头的拾页 Token"
            />
          </label>
          <small id="hint">{msg}</small>
          <button className="primary mButton mSolid">
            验证并保存 <ArrowRight />
          </button>
          <small>仅限自己的设备。请勿填写 Cloudflare API Token。</small>
          {saved && (
            <>
              <Button data-a="retry">返回已保存的连接</Button>
              <Button data-a="logout">清除本机连接</Button>
            </>
          )}
          <a href="/ai/" target="_blank" rel="noopener">
            AI 使用目录 ↗
          </a>
        </form>
      </section>
    </div>,
  );
}
import { CollectionPage, type Collection } from "./Collections";
export function collection(el: HTMLElement, model: Collection | Words) {
  if (!desk || !el.querySelector(":scope > .react9")) {
    desk?.unmount();
    const host = document.createElement("div");
    host.className = "react9";
    el.replaceChildren(host);
    desk = createRoot(host);
  }
  flushSync(() =>
    desk!.render(
      model.kind === "words" ? (
        <WordDesk {...model} />
      ) : (
        <CollectionPage {...model} />
      ),
    ),
  );
}
function SettingsIndex() {
  const reduced = ui((s) => s.quiet);
  const items = [
    ["学习偏好", "p-preferences"],
    ["数据连接", "p-ticket"],
    ["智能学习", "aiGate"],
    ["语音与音效", "studio6"],
    ["AI 接入", "aiBox"],
    ["本机与备份", "p-storage"],
    ["使用手册", "p-links"],
  ];
  return (
    <div className="settingsIndex">
      {items.map(([label, target]) => (
        <Button
          key={target}
          variant="bare"
          onClick={() => {
            const el = document.querySelector<HTMLElement>(".prefs ." + target);
            if (!el) return;
            el.tabIndex = -1;
            el.focus({ preventScroll: true });
            el.scrollIntoView({
              block: "start",
              behavior: reduced ? "instant" : "smooth",
            });
          }}
        >
          {label}
        </Button>
      ))}
      <Button aria-pressed={reduced} onClick={quiet}>
        减少动效 · {reduced ? "开" : "关"}
      </Button>
    </div>
  );
}
