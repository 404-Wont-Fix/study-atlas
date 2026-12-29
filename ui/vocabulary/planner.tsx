import { paint, release } from "../mount";
import { useState } from "react";
type Pair = [string, string];
type Word = { word: string; meaning: string; id: string };
type Draft = {
  mode: string;
  day: string;
  batch: string;
  size: number;
  order: string;
  modes: string[];
  counts: Record<string, number>;
  flow: string;
  rounds: number;
  minutes: number;
  dailyMinutes: number;
  goal: number;
  review: number;
  retest: boolean;
};
type Route = {
  kind: "plan";
  p: Draft;
  step: number;
  scopes: Pair[];
  sizes: number[];
  hints: string[];
  day: string;
  peek: string[];
  dates: Pair[];
  rank: Pair[];
  list: { name: string }[];
  avail: number;
  order: string[];
  notes: string[];
  presets: Record<string, string[]>;
};
type ByDay = {
  kind: "dates";
  field: string;
  day: string;
  sel: Set<string>;
  groups: { day: string; words: Word[] }[];
};
type Preview = {
  kind: "preview";
  p: Draft;
  words: Word[];
  n: number;
  total: number;
  route: string;
};
function select(id: string, rows: Pair[], value: string) {
  return (
    <select id={id} aria-label={rows[0]?.[1] || id} defaultValue={value}>
      {rows.map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}
function Wizard({
  p,
  step,
  scopes,
  sizes,
  hints,
  day,
  peek,
  dates,
  rank,
  list,
  avail,
  order,
  notes,
  presets,
}: Route) {
  const [modes, set] = useState(p.modes);
  const [size, amount] = useState(p.size);
  function number(
    k: "size" | "minutes" | "rounds" | "goal" | "dailyMinutes",
    title: string,
    min: number,
    max: number,
  ) {
    return (
      <label>
        {title}
        <input
          type="number"
          min={min}
          max={max}
          data-num={k}
          defaultValue={k === "minutes" && !p[k] ? "" : p[k]}
          placeholder="不限时"
          onInput={
            k === "size" ? (e) => amount(+e.currentTarget.value) : undefined
          }
        />
      </label>
    );
  }
  return (
    <section className="planner5 wizard6">
      <div className="split">
        <small className="edition">航线规划　 /　 0{step}　 ·　 04</small>
        <button className="link" data-a="close">
          关闭 ×
        </button>
      </div>
      <div className="bar">
        <i style={{ width: 25 * step + "%" }} />
      </div>
      <div data-step6="1" hidden={step !== 1}>
        <h2>这次想练哪些词？</h2>
        <div className="scope6">
          {scopes.slice(0, 6).map(([k, t], i) => (
            <button key={k} data-a={"nxScope:" + k} aria-pressed={p.mode === k}>
              <b>
                {t} · {sizes[i]}
              </b>
              <small>{hints[i]}</small>
            </button>
          ))}
        </div>
        <label>全部范围与专项筛选{select("scope4", scopes, p.mode)}</label>
        <label id="dayline" hidden={p.mode !== "day"}>
          录入日
          <input type="date" id="day5" defaultValue={day} />
        </label>
        {p.mode === "day" && (
          <p className="dayPeek5">
            {peek.length
              ? "共 " + peek.length + " 词　" + peek.join(" · ")
              : "这一天还没有录入的词条。"}
          </p>
        )}
        <div className="dayOpen5">
          <small>按日期核对、精确勾选具体词条</small>
          <button data-a="nxDayPick">日期词表</button>
        </div>
        <label id="batchline" hidden={p.mode !== "batch"}>
          同秒录入{select("batch5", dates, String(p.batch))}
        </label>
        {!!list.length && (
          <>
            <h3>已存路线</h3>
            <div className="row">
              {list.map((x, i) => (
                <div key={i} className="row">
                  <button data-a={"nxLoad:" + i}>{x.name}</button>
                  <button
                    className="link"
                    aria-label={"删除方案 " + x.name}
                    data-a={"nxDrop:" + i}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      <div data-step6="2" hidden={step !== 2}>
        <h2>本轮练多少词？</h2>
        <p>可选 {avail} 词。初识时每批最多 8 张牌，同一词可在多个阶段出现。</p>
        <div className="row">
          {[...new Set([10, 20, 30, Math.min(120, avail)])]
            .filter(Boolean)
            .map((n) => (
              <button
                key={n}
                data-a={"nxAmount:" + n}
                aria-pressed={size === n}
              >
                {n === Math.min(120, avail)
                  ? avail > 120
                    ? "本轮最多 120"
                    : "全部 " + n
                  : n + " 词"}
              </button>
            ))}
        </div>
        <div className="spec5">
          {number("size", "自定词数 · 1–120", 1, 120)}
          <label>选词顺序{select("rank4", rank, p.order)}</label>
        </div>
        <p>到期词按到期时间优先。题量和训练轮数可在下一步调整。</p>
      </div>
      <div data-step6="3" hidden={step !== 3}>
        <h2>用什么方式练习？</h2>
        <div className="row">
          {Object.entries(presets).map(([t, arr], i) => (
            <button
              key={t}
              data-a={"nxPreset:" + i}
              aria-pressed={arr.join() === modes.join()}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="scope6">
          {order.map((k, i) => (
            <label key={k}>
              <input
                type="checkbox"
                data-stage={k}
                checked={modes.includes(k)}
                onChange={(e) =>
                  set(
                    order.filter((x) =>
                      x === k ? e.target.checked : modes.includes(x),
                    ),
                  )
                }
              />
              <span>
                <b>{k === "独立回忆" ? "独立回忆 · 默写" : k}</b>
                <small>{notes[i]}</small>
              </span>
            </label>
          ))}
        </div>
        <details id="advanced6">
          <summary>调整顺序、题量及复测</summary>
          <div className="spec5">
            <label>
              训练策略
              {select(
                "flow5",
                [
                  ["ordered", "按列表顺序"],
                  ["mix", "打乱题目"],
                ],
                p.flow,
              )}
            </label>
            {number("rounds", "轮数 · 初识仅一次", 1, 6)}
            {number("minutes", "目标分钟", 1, 300)}
          </div>
          <label>
            <input
              type="checkbox"
              id="retest6"
              defaultChecked={p.retest !== false}
            />{" "}
            错题及提示题间隔复测
          </label>
          <p>题量留空表示全部。初识上限会限定整轮词单。↑ 前移阶段。</p>
          <div className="limits6">
            {order.map((k) => (
              <div key={k} data-extra={k} hidden={!modes.includes(k)}>
                {k}
                <input
                  type="number"
                  min={1}
                  max={120}
                  placeholder="练习全部"
                  aria-label={k + "题量上限"}
                  data-count={k}
                  defaultValue={p.counts[k] || ""}
                />
                {k !== "初识" && (
                  <button
                    className="link"
                    data-a={"nxUp:" + k}
                    aria-label={"前移" + k}
                  >
                    ↑
                  </button>
                )}
              </div>
            ))}
          </div>
        </details>
        <details>
          <summary>保存方案与每日目标</summary>
          <div className="row">
            <input id="profile5" maxLength={22} placeholder="方案名" />
            <button data-a="nxStore">另存方案</button>
          </div>
          <div className="spec5">
            <div className="quickGoals">
              {[0, 5, 10, 15, 20, 30, 50].map((n) => (
                <button
                  key={n}
                  data-a={"nxGoal:" + n}
                  aria-pressed={p.goal === n}
                >
                  {n} 词
                </button>
              ))}
            </div>
            {number("goal", "自定义新词 0–100", 0, 100)}
            {number("dailyMinutes", "每日时间预算（分钟）", 5, 180)}
          </div>
          <p>仅保存为默认时更新每日目标。首页智能入口始终按学习进度安排。</p>
          <button data-a="fxSave">保存为默认</button>
        </details>
      </div>
      <p id="planMsg" role="alert" />
      <div className="split">
        <button data-a={step === 1 ? "close" : "nxBack"}>
          {step === 1 ? "取消" : "← 上一步"}
        </button>
        <button
          className="primary"
          data-a={step === 3 ? "nxPreview" : "nxForward"}
        >
          {step === 3 ? "预览本轮 →" : "下一步 →"}
        </button>
      </div>
    </section>
  );
}
function Dates({ groups, field, day, sel }: ByDay) {
  const words = groups.find((g) => g.day === day)?.words || [];
  return (
    <section className="planner5 dayPick5">
      <small className="edition">DATE LEDGER　/　按日期挑词</small>
      <h2>先选日期，再勾选当天的词</h2>
      <p>
        {field === "added" ? "按录入日" : "按首次学习日"}分组 · {groups.length}{" "}
        天 / {groups.reduce((s, g) => s + g.words.length, 0)} 词
      </p>
      <div className="row">
        <button data-a="nxDaySrc:added" aria-pressed={field === "added"}>
          录入日
        </button>
        <button data-a="nxDaySrc:met" aria-pressed={field === "met"}>
          首次学习日
        </button>
      </div>
      <div className="dayBody5">
        <div className="dayDates5" role="list" aria-label="日期">
          {groups.map((g) => (
            <button
              key={g.day}
              className="dayDate5"
              data-a={"nxDaySel:" + g.day}
              aria-pressed={g.day === day}
            >
              <b>{g.day.slice(5)}</b>
              <small>{g.words.length} 词</small>
            </button>
          ))}
          {!groups.length && "没有日期记录。"}
        </div>
        <div>
          <div className="split">
            <b id="dayCount">
              {(day || "—") + " · 已选 " + sel.size + " / " + words.length}
            </b>
            <div className="row">
              <button data-a="nxDayAll">全选</button>
              <button data-a="nxDayNone">清空</button>
            </div>
          </div>
          <div className="dayWords5" role="list" aria-label="词条">
            {words.map((w) => (
              <button
                key={w.id}
                className="dayWord5"
                data-a={"nxDayWord:" + w.id}
                aria-pressed={sel.has(w.id)}
              >
                <b>{w.word}</b>
                <small>{w.meaning}</small>
              </button>
            ))}
            {!words.length && "这一天没有词条。"}
          </div>
        </div>
      </div>
      <div className="split">
        <button data-a="nxDayBack">← 返回调整</button>
        <button data-a="nxDayGo" className="primary">
          练习所选 →
        </button>
      </div>
    </section>
  );
}
function Itinerary({ words, n, total, route, p }: Preview) {
  return (
    <section className="planner5">
      <small className="edition">ITINERARY　/　本轮预览</small>
      <h2>
        新词 {n}　复习 {words.length - n}　共 {total} 项
      </h2>
      <p>{words.map((w) => w.word).join("　·　")}</p>
      <p>{route}</p>
      <p>
        每日目标　新词 {p.goal} / 复习 {p.review}
        {p.minutes ? "　·　本轮 " + p.minutes + " 分钟" : ""}
      </p>
      <small>
        缺少可区分选项时改为输入。{p.flow === "mix" ? "混合抽取" : "按阶段练习"}{" "}
        · {p.retest === false ? "关闭额外复测" : "间隔复测最多追加 40 项"}。
      </small>
      <div className="split">
        <button data-a="nxEdit">← 调整</button>
        <button className="primary" data-a="nxLaunch">
          开始学习 →
        </button>
      </div>
    </section>
  );
}
export function planner(d: HTMLDialogElement, m: Route | ByDay | Preview) {
  release(d);
  paint(
    d,
    m.kind === "plan" ? (
      <Wizard {...m} />
    ) : m.kind === "dates" ? (
      <Dates {...m} />
    ) : (
      <Itinerary {...m} />
    ),
  );
  if (!d.open) d.showModal();
}
