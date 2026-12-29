import { Rhythm } from "./rhythm";
import { Priority, Changes } from "./priority";
import { Process, SamplePanel } from "./cloud";
import { useState } from "react";
import { RefreshCw, Clock, Target, CalendarDays, PenLine } from "lucide-react";
import "./report.css";
type Count = { n: number; good: number };
type Day = Count & {
  paper: number;
  practice: number;
  day: string;
  seconds: number;
  events: number;
};
type Point = Count & { k: string; s: string; goal: number; streak: number };
export type ReportPage = {
  kind: "report";
  scope: string;
  chapter: number;
  span: number;
  labels: string[];
  subjects: { s: string; name: string }[];

  model: Count & {
    days: Day[];
    sec: number;
    before: number;
    active: number;
    at: number;
    solo: number;
    ability: (Count & { kind: string; covered: number; solo: number })[];
    old: Count[];
  };
  data: {
    from: string;
    current: string;
    change4: (Count & {
      s: string;
      k: string;
      total: number;
      allGood: number;
    })[];
    points: Point[];
    tags: (Count & { tag: string })[];
    words: { due: number; soon: number; total: number; fresh: number };
    hard: { word: string; errors: number }[];
    pace: (Count & { type: string; timed: number; seconds: number })[];
    quality: { lucky: number; unknowns: number };
  };
};
const percent = (n: number, total: number) =>
  total ? Math.round((100 * n) / total) + "%" : "—";
const time = (s: number) =>
  s >= 3600
    ? Math.floor(s / 3600) + "时 " + Math.floor((s % 3600) / 60) + "分"
    : s >= 60
      ? Math.floor(s / 60) + "分钟"
      : s + "秒";
function Track({ name, x, note }: { name: string; x: Count; note?: string }) {
  return (
    <div className="inkTrack">
      <div>
        <strong>{name}</strong>
        <span>
          {x.good} / {x.n}　{percent(x.good, x.n)}
        </span>
      </div>
      <progress value={x.good} max={x.n || 1} />
      {note && <small>{note}</small>}
    </div>
  );
}
export function Report(p: ReportPage) {
  const { model: m, data: d, chapter: c, span } = p;
  const tags = [...d.tags].sort((x, y) => y.n - y.good - (x.n - x.good));
  const [filter, setFilter] = useState("");
  const points = d.points
    .filter((t) => t.k.toLowerCase().includes(filter.toLowerCase()))
    .sort(
      (a, b) =>
        Number(a.streak >= a.goal) - Number(b.streak >= b.goal) ||
        b.n - b.good - (a.n - a.good),
    );
  const subjects = new Map(p.subjects.map((x) => [x.s, x.name]));

  const previous = m.old.reduce((n, x) => n + x.n, 0);
  const oldGood = m.old.reduce((n, x) => n + x.good, 0);
  const delta =
    previous && m.n
      ? Math.round(100 * (m.good / m.n - oldGood / previous))
      : null;
  const solo = m.ability.reduce((n, x) => n + x.solo, 0),
    covered = m.ability.reduce((n, x) => n + (x.covered || 0), 0),
    work = m.ability.reduce((n, x) => n + x.n, 0);
  const cards =
    c === 2
      ? ([
          [
            Clock,
            "词汇学习",
            time(m.days.reduce((n, x) => n + x.practice, 0)),
            "所选时段",
          ],
          [
            CalendarDays,
            "已接触",
            String(d.words.total - d.words.fresh) + " 词",
            "全局词库 " + d.words.total + " 词",
          ],
          [PenLine, "主动训练", work + " 次", "不含初识和浏览"],
          [
            Target,
            "独立答对",
            covered >= 10 ? percent(solo, covered) : "样本不足",
            solo + " / " + covered + " 次有记录",
          ],
        ] as const)
      : ([
          [
            Clock,
            "有效学习",
            m.sec || !m.n ? time(m.sec) : "未计时",
            "上期 " + time(m.before),
          ],
          [
            CalendarDays,
            "活跃天数",
            m.active + " 天",
            "近 " + span + " 天 · " + percent(m.active, span),
          ],
          [PenLine, "试卷作答", m.n + " 题", "独立答对 " + m.solo + " 题"],
          [
            Target,
            "试卷正确率",
            percent(m.good, m.n),
            delta == null
              ? "暂无上期对比"
              : "较上期 " + (delta > 0 ? "+" : "") + delta + " 个百分点",
          ],
        ] as const);
  return (
    <section className="journalReport">
      <header>
        <div>
          <small>
            拾页　/　研习记录　　{d.from} — {d.current}
          </small>
          <h1>{p.labels[c]}</h1>
        </div>
        <div>
          <select id="obScope" aria-label="学科" defaultValue={p.scope}>
            <option value="">全部学科</option>
            {p.subjects.map((x) => (
              <option key={x.s} value={x.s}>
                {x.name}
              </option>
            ))}
          </select>
          <button data-a="ixDetail">全屏观测台 ↗</button>
          {[7, 28, 90].map((n) => (
            <button key={n} data-a={"ixTime:" + n} aria-pressed={span === n}>
              {n} 天
            </button>
          ))}
          <button aria-label="刷新" data-a="ixRefresh">
            <RefreshCw size={16} />
          </button>
        </div>
      </header>
      <div className="indexTabs">
        {p.labels.map((label, i) => (
          <button key={i} data-a={"ixChapter:" + i} aria-pressed={c === i}>
            0{i + 1}　{label}
          </button>
        ))}
      </div>
      <div className="inkMetrics">
        {cards.map(([Icon, label, value, note], idx) => (
          <section key={label}>
            <Icon size={20} />
            {label}
            <strong>{value}</strong>
            <small>{note}</small>
            {c !== 2 && (
              <div aria-hidden="true" className="spark13">
                {m.days.slice(-14).map((x) => {
                  const n =
                    idx === 0
                      ? x.seconds
                      : idx === 1
                        ? Number(!!(x.n || x.events || x.seconds))
                        : idx === 2
                          ? x.n
                          : x.n
                            ? x.good / x.n
                            : 0;
                  const max =
                    idx === 0
                      ? Math.max(1, ...m.days.map((d) => d.seconds))
                      : idx === 2
                        ? Math.max(1, ...m.days.map((d) => d.n))
                        : 1;
                  return (
                    <i
                      key={x.day}
                      style={{ height: Math.max(1, (n / max) * 19) }}
                    />
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>
      <div className="inkSpread">
        {c !== 3 && <Rhythm {...p} />}
        {c !== 3 && <Priority {...p} />}
        {c === 1 && (
          <section>
            <h2>答题独立性</h2>
            <Track name="独立答对" x={{ n: m.n, good: m.solo }} />
            <p>
              猜对 {d.quality.lucky || 0} 题　标记不会 {d.quality.unknowns || 0}{" "}
              题
            </p>
            <button data-lab={"exam:" + span}>题型复测 ↗</button>{" "}
            <button data-a="nav:2">交卷记录</button>
          </section>
        )}
        {c !== 2 && <Changes {...p} />}
        {c < 2 && <Process scope={p.scope} />}
        {c < 2 && (
          <section>
            <h2>题型表现</h2>
            {d.pace.map((x) => (
              <Track
                key={x.type}
                name={
                  (
                    {
                      single: "单选",
                      multi: "多选",
                      fill: "填空",
                      judge: "判断",
                      tf: "判断",
                    } as Record<string, string>
                  )[x.type] || x.type
                }
                x={x}
                note={
                  x.timed
                    ? "平均 " +
                      Math.round(x.seconds / x.timed) +
                      " 秒 · " +
                      x.timed +
                      " 题计时"
                    : "暂无计时"
                }
              />
            ))}
            {!d.pace.length && "交卷后显示题型表现。"}
          </section>
        )}
        {c !== 2 && (
          <section>
            <h2>失分标签 · 同题可含多个标签</h2>
            {tags.slice(0, c === 3 ? undefined : 6).map((x) => (
              <Track key={x.tag} name={x.tag} x={x} />
            ))}
            {!tags.length && "暂无标签记录。"}
            <button data-a="nav:3">订正错题 ↗</button>
          </section>
        )}
        {c === 2 && (
          <>
            <section>
              <h2>英语词库 · 全局快照</h2>
              <h3>当前到期 {d.words.due} 词</h3>
              <p>未来 24 小时新增 {d.words.soon} 词</p>
              <Track
                name="接触进度"
                x={{ n: d.words.total, good: d.words.total - d.words.fresh }}
              />
              <button data-lab={"report:" + span}>专项分析 ↗</button>{" "}
              <button data-a="nav:10">开始学习</button>
            </section>
            <section>
              <h2>能力对比 · 所选范围</h2>
              {m.ability.map((x) => (
                <Track
                  key={x.kind}
                  name={x.kind}
                  x={x}
                  note={
                    x.covered
                      ? "独立答对 " + x.solo + " / " + x.covered + " 次有记录"
                      : "暂无独立作答证据"
                  }
                />
              ))}
              {!m.ability.length && "暂无训练记录"}
            </section>
            <section>
              <h2>易错词 · 全局累计</h2>
              {d.hard.map((x, i) => (
                <p key={i}>
                  {x.word}　失误 {x.errors} 次
                </p>
              ))}
              {!d.hard.length && <p>暂无易错词记录</p>}
              <button data-a="ixBook">个人词库</button>
            </section>
          </>
        )}
        {c === 3 && (
          <section>
            <h2>知识点 · 累计</h2>
            <input
              placeholder="查找知识点"
              aria-label="查找知识点"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            {points.map((x, i) => (
              <Track
                key={i}
                name={subjects.get(x.s) + " · " + x.k}
                x={x}
                note={"连续通过 " + x.streak + " / " + x.goal}
              />
            ))}
            {!points.length && <p>未找到知识点。</p>}
            <button data-a="nav:4">知识点目录 ↗</button>
          </section>
        )}
        <section className="sample13">
          <h2>全站活动 · 云端采样</h2>
          <p>正式成绩取自 D1，云端采样仅供对照。</p>
          <SamplePanel />
        </section>
      </div>
    </section>
  );
}
