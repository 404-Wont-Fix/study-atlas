import { useState, type CSSProperties } from "react";
import parse, { Element } from "html-react-parser";
import {
  Home,
  ChartNoAxesCombined,
  BookOpen,
  Languages,
  Network,
  Maximize,
  RefreshCw,
} from "lucide-react";
import type { ReportPage } from "./report";
import { SamplePanel } from "./cloud";
export type Detail = Omit<ReportPage, "kind"> & {
  kind: "observatory";
  metrics: string;
  headline: string;
  content: string;
};
function Trend({ model }: Pick<Detail, "model">) {
  const { days } = model;
  const [at, select] = useState(Math.max(0, model.at));
  const [mode, set] = useState(0);
  const pairs = days.map((x) =>
    mode === 0
      ? [x.paper / 60, x.practice / 60]
      : mode === 1
        ? [x.good, x.n - x.good]
        : [x.events, 0],
  );
  const peak = Math.max(1, ...pairs.map(([a, b]) => a + b));
  const unit = 10 ** Math.floor(Math.log10(peak)),
    max = Math.ceil(peak / unit) * unit;
  const width = 840 / days.length;
  const day = days[at];
  const color = mode === 1 ? "#ff9070" : "#849dfc";
  const pick = (i: number) => select(Math.max(0, Math.min(days.length - 1, i)));
  return (
    <section id="obGraph" className="obPanel obWide">
      <div className="obRow">
        <h3>学习轨迹</h3>
        <div className="obSwitch">
          {["时长", "答题", "训练"].map((label, i) => (
            <button key={i} aria-pressed={mode === i} onClick={() => set(i)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="obLegend" style={{ "--second": color } as CSSProperties}>
        <i />
        {mode !== 2 && <i />}
        {["试卷 / 训练 · 分钟", "答对 / 未答对 · 题", "训练记录 · 次"][mode]}
      </div>
      <div className="obPlot">
        <div className="obTicks">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i}>{+(max * (1 - i / 4)).toFixed(1)}</span>
          ))}
        </div>
        <svg
          viewBox="0 0 840 172"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {[2, 44, 86, 128, 170].map((y) => (
            <path
              key={y}
              stroke="#9dcde42b"
              strokeDasharray="5 6"
              d={"M0 " + y + "H840"}
            />
          ))}
          {pairs.map(([a, b], i) => {
            const h = (a * 168) / max,
              j = (b * 168) / max,
              x = width * (i + 0.18);
            return (
              <g key={i}>
                <rect
                  x={x}
                  y={170 - h}
                  width={width * 0.64}
                  height={h}
                  rx={2}
                  fill="#60dcca"
                />
                <rect
                  x={x}
                  y={170 - h - j}
                  width={width * 0.64}
                  height={j}
                  fill={color}
                />
              </g>
            );
          })}
          <polyline
            fill="none"
            stroke="#ffe1a1"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
            points={pairs
              .map(([a, b], i) =>
                [width * (i + 0.5), 170 - (168 * (a + b)) / max].join(","),
              )
              .join(" ")}
          />
        </svg>
        <i
          id="obCursor"
          style={{ left: ((at + 0.5) * 100) / days.length + "%" }}
        />
        <input
          id="obTrack"
          type="range"
          min={0}
          max={days.length - 1}
          value={at}
          aria-label="按日期查看学习量"
          aria-valuetext={day.day + " 作答 " + day.n}
          onChange={(e) => pick(+e.target.value)}
          onPointerMove={(e) => {
            if (e.pointerType !== "mouse" || e.buttons) return;
            const box = e.currentTarget.getBoundingClientRect();
            pick(
              Math.floor(((e.clientX - box.left) * days.length) / box.width),
            );
          }}
        />
      </div>
      <div className="obDates">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <span key={f}>
            {days[Math.round((days.length - 1) * f)].day.slice(5)}
          </span>
        ))}
      </div>
      <div className="obPicker">
        <button onClick={() => pick(at - 1)} disabled={!at} aria-label="前一天">
          ‹
        </button>
        <div id="obFocus">
          <button data-a={"ixOpen:" + day.day}>{day.day.slice(5)} ↗</button>
          <span>
            学习{" "}
            <b>
              {Math.floor(day.seconds / 60)} 分 {day.seconds % 60} 秒
            </b>
          </span>
          <span>
            答对{" "}
            <b>
              {day.good} / {day.n}
            </b>
          </span>
          <span>
            训练 <b>{day.events} 次</b>
          </span>
        </div>
        <button
          disabled={at === days.length - 1}
          onClick={() => pick(at + 1)}
          aria-label="后一天"
        >
          ›
        </button>
      </div>
    </section>
  );
}
function Cluster({ data: { points }, subjects }: Detail) {
  const [i, set] = useState(0);
  const top = Math.max(1, ...points.map((t) => t.n)),
    cur = points[i];
  if (!cur) return <p>完成带标签的试题后显示知识点分布</p>;
  const subject = (s: string) => subjects.find((x) => x.s === s)?.name || s;
  return (
    <div className="obField" id="obCluster">
      <div className="obMap">
        <small>累计正确率</small>
        <div className="obXY">
          <div className="obY">
            100%
            <br />
            50%
            <br />
            0%
          </div>
          {points.map((t, j) => {
            const y = t.n ? 100 * (1 - t.good / t.n) : 100;
            return (
              <button
                key={j}
                className="obDot"
                style={
                  {
                    left: (t.n / top) * 100 + "%",
                    top: y + "%",
                    "--diam":
                      12 +
                      Math.min(21, Math.sqrt(Math.max(0, t.n - t.good)) * 3) +
                      "px",
                    "--dot":
                      t.streak >= t.goal
                        ? "#62e2cb"
                        : y > 30
                          ? "#ff9678"
                          : "#ffd487",
                  } as CSSProperties
                }
                title={subject(t.s) + " · " + t.k}
                onClick={() => set(j)}
                aria-pressed={j === i}
              >
                <span>{t.k}</span>
              </button>
            );
          })}
        </div>
        <div className="obAxis">
          <span>0</span>
          <span>累计作答题次 →</span>
          <span>{top}</span>
        </div>
      </div>
      <div className="obStar">
        <small>
          {subject(cur.s)}　·　{i + 1} / {points.length}
        </small>
        <h3>{cur.k}</h3>
        <strong>
          {cur.n ? Math.round((100 * cur.good) / cur.n) + "%" : "—"}
        </strong>
        <p>
          答对 {cur.good} / {cur.n}　连续达标 {cur.streak} / {cur.goal}
        </p>
        <div className="obRow">
          <button
            onClick={() => set((i + points.length - 1) % points.length)}
            aria-label="上一项"
          >
            ‹
          </button>
          <button data-lab={"atlasTopic:" + i}>复练错题与猜题 ↗</button>
          <button
            onClick={() => set((i + 1) % points.length)}
            aria-label="下一项"
          >
            ›
          </button>
        </div>
      </div>
    </div>
  );
}
const icons = [ChartNoAxesCombined, BookOpen, Languages, Network];
export function Observatory(m: Detail) {
  const { labels, chapter, data, subjects, scope, span } = m;
  return (
    <div className="observatory">
      <nav className="obRail" aria-label="观测站导航">
        <button data-a="nav:0" className="obBack">
          <Home />
          <span>学习桌</span>
        </button>
        {labels.map((label, i) => {
          const Icon = icons[i];
          return (
            <button
              key={i}
              data-a={"ixChapter:" + i}
              aria-pressed={chapter === i}
            >
              <Icon />
              <span>{label}</span>
            </button>
          );
        })}
        {document.fullscreenEnabled && (
          <button className="obZoom" data-a="ixFull">
            <Maximize />
            <span>全屏</span>
          </button>
        )}
      </nav>
      <header className="obHead">
        <div className="obTitle">
          <small>拾页　/　ATLAS　　0{chapter + 1}</small>
          <h1>{labels[chapter]}</h1>
          <p>
            {data.from}　—　{data.current}
          </p>
        </div>
        <div className="obScope">
          <select id="obScope" aria-label="学科" defaultValue={scope}>
            <option value="">全部学科</option>
            {subjects.map((x) => (
              <option key={x.s} value={x.s}>
                {x.name}
              </option>
            ))}
          </select>
          <button data-a="ixRefresh" aria-label="刷新统计">
            <RefreshCw size={16} />
          </button>
        </div>
        <div className="obRange">
          <div className="obScale">
            {[7, 28, 90].map((n) => (
              <button key={n} data-a={"ixTime:" + n} aria-pressed={span === n}>
                {n} 天
              </button>
            ))}
          </div>
        </div>
      </header>
      {chapter === 2 ? (
        <div className="obGuide">
          英语词库全局快照 · 复习压力按当前时间计算，考查次数不含初识和浏览。
        </div>
      ) : (
        <>
          <div className="obMetrics">{parse(m.metrics)}</div>
          {parse(m.headline)}
        </>
      )}
      <div className="obGrid">
        {parse(m.content, {
          replace: (node) => {
            if (!(node instanceof Element)) return;
            switch (node.attribs.id) {
              case "obGraph":
                return <Trend model={m.model} />;
              case "obCluster":
                return <Cluster {...m} />;
              case "aePanel":
                return (
                  <section id="aePanel" className="obPanel obFull">
                    <h3>云端采样</h3>
                    <SamplePanel />
                  </section>
                );
            }
          },
        })}
      </div>
      <footer>
        拾页　✧　北京时间　·　D1
        学习记录　·　前期为此前等长区间　·　均时仅计入有逐题计时的作答　·　同一道题可包含多个知识点
      </footer>
    </div>
  );
}
