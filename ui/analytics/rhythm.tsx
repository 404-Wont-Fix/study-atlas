import { useState } from "react";
import type { ReportPage } from "./report";
const modes = ["学习时长", "试卷作答", "词汇记录"];
const labels = [
  ["试卷", "词汇"],
  ["答对", "未答对"],
  ["训练与浏览", ""],
];
export function Rhythm({ model: m, chapter }: ReportPage) {
  const [mode, set] = useState(
      chapter === 2 ? 2 : chapter === 1 || (!m.sec && m.n) ? 1 : 0,
    ),
    [at, pick] = useState(Math.max(0, m.at));
  const rows = m.days.map((d) =>
    mode === 0
      ? [d.paper / 60, d.practice / 60]
      : mode === 1
        ? [d.good, d.n - d.good]
        : [d.events, 0],
  );
  const top = Math.max(1, ...rows.map(([a, b]) => a + b)),
    peak = Math.ceil(top / 4) * 4;
  const line = (sum: boolean) =>
    rows
      .map(([a, b], i) =>
        [
          ((i + 0.5) * 900) / rows.length,
          180 - ((a + (sum ? b : 0)) * 180) / peak,
        ].join(","),
      )
      .join(" ");
  const day = m.days[at],
    unit = mode === 0 ? "分" : "次";
  return (
    <section className="inkChart">
      <div className="quillRow">
        <h2>学习轨迹</h2>
        <div>
          {modes.map((x, i) => (
            <button key={i} aria-pressed={i === mode} onClick={() => set(i)}>
              {x}
            </button>
          ))}
        </div>
      </div>
      <div className="quillRow">
        <small>{day.day}</small>
        <div>
          {labels[mode].map(
            (x, j) =>
              x && (
                <span key={j} className="legend13">
                  {x}{" "}
                  <b>
                    {+rows[at][j].toFixed(1)} {unit}
                  </b>
                </span>
              ),
          )}
        </div>
      </div>
      <div className="graph13">
        <div>
          {[4, 3, 2, 1, 0].map((n) => (
            <small key={n}>{(peak * n) / 4}</small>
          ))}
        </div>
        <div className="inkPlot">
          <svg
            viewBox="0 0 900 180"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {[0, 45, 90, 135, 180].map((y) => (
              <path
                key={y}
                d={"M0 " + y + "H900"}
                stroke="currentColor"
                opacity=".17"
                strokeDasharray="4 4"
              />
            ))}
            {[true, false].map((sum, j) => (
              <g key={j} color={j ? "#537955" : "#d98a45"}>
                <polygon
                  points={"0,180 " + line(sum) + " 900,180"}
                  fill="currentColor"
                  opacity={j ? 0.45 : 0.28}
                />
                <polyline
                  points={line(sum)}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.4}
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            ))}
          </svg>
          {m.days.map((d, i) => (
            <button
              key={d.day}
              onFocus={() => pick(i)}
              onMouseEnter={() => pick(i)}
              onClick={() => pick(i)}
              aria-label={
                d.day +
                " " +
                modes[mode] +
                " " +
                +(rows[i][0] + rows[i][1]).toFixed(1) +
                unit
              }
              aria-pressed={i === at}
            >
              {i === at && (
                <b
                  style={{
                    bottom: (100 * (rows[i][0] + rows[i][1])) / peak + "%",
                  }}
                />
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="quillRow">
        {[0, 0.25, 0.5, 0.75, 1].map((x) => (
          <small key={x}>
            {m.days[Math.round((m.days.length - 1) * x)].day.slice(5)}
          </small>
        ))}
      </div>
      <input
        aria-label="选择日期"
        type="range"
        min={0}
        max={m.days.length - 1}
        value={at}
        onChange={(e) => pick(+e.target.value)}
      />
      <button className="inkDay" data-a={"ixOpen:" + day.day}>
        查看 {day.day.slice(5)} 日历　·　试卷答对 {day.good}/{day.n}　·　词汇{" "}
        {day.events} 次 ↗
      </button>
    </section>
  );
}
