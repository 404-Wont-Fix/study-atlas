import { Coach, review } from "../coach/coach";
import type { ReportPage } from "./report";
export function Priority({
  data: d,
  model: m,
  subjects,
  scope,
  span,
  chapter,
}: ReportPage) {
  const weak = d.tags.find((x) => x.good < x.n);
  const focus = d.points.find((x) => x.good < x.n && x.streak < x.goal);
  const vocab =
    !scope || subjects.some((x) => x.s === scope && x.name === "英语");
  const skill = m.ability.find((x) => x.good < x.n && x.covered >= 10);
  const facts = [
    subjects.find((x) => x.s === scope)?.name || "全部学科",
    d.from + " 至 " + d.current,
    "活跃 " + m.active + " 天，学习 " + Math.round(m.sec / 60) + " 分钟",
    m.n
      ? "试卷 " +
        m.n +
        " 题，答对 " +
        m.good +
        "，独立答对 " +
        m.solo +
        "，猜对 " +
        (d.quality.lucky || 0)
      : "本期没有试卷记录",
    weak
      ? "本期失分标签 " +
        weak.tag +
        "，失分 " +
        (weak.n - weak.good) +
        "/" +
        weak.n
      : "",
    vocab ? "英语全局当前到期 " + d.words.due + " 词" : "",
    skill ? skill.kind + " 独立答对 " + skill.solo + "/" + skill.covered : "",
  ];
  return (
    <section className="plan13">
      <div className="quillRow">
        <small>复习书签　/　今日</small>
        <svg width="28" height="40" viewBox="0 0 28 40" aria-hidden="true">
          <path d="M1 0H27V38L14 30 1 38Z" fill="#bd5734" />
          <path
            d="M14 6L16 14 23 16 16 18 14 26 12 18 5 16 12 14Z"
            fill="#ffe8ae"
          />
        </svg>
      </div>
      {chapter !== 2 && (
        <>
          <h3>{weak?.tag || "试卷复习"}</h3>
          <p>
            {weak
              ? "近 " +
                span +
                " 天失分 " +
                (weak.n - weak.good) +
                " / " +
                weak.n +
                " 次。"
              : m.n
                ? "本期没有失分标签。"
                : "完成一套试卷后查看失分分布。"}
          </p>
          <button data-a={weak ? "nav:3" : "nav:1"}>
            {weak ? "打开错题本" : "打开试卷夹"} ↗
          </button>
          {focus && (
            <p>
              累计待巩固　
              <button data-lab={"atlasTopic:" + d.points.indexOf(focus)}>
                复练 {focus.k} ↗
              </button>
            </p>
          )}
        </>
      )}
      {vocab && (
        <>
          <h3>英语 · {d.words.due} 词到期</h3>
          <p>
            {skill
              ? skill.kind +
                " 独立答对 " +
                skill.solo +
                " / " +
                skill.covered +
                " 次。"
              : "未来 24 小时另有 " + d.words.soon + " 词到期。"}
          </p>
          <button data-a="nav:10">进入记单词 ↗</button>
        </>
      )}
      {(m.active > 0 || m.n > 0) && (
        <Coach
          label="AI 制定复习计划"
          request={review(
            "只根据学习记录安排下一次练习，区分试卷和词汇，给出具体步骤",
            facts,
          )}
        />
      )}
    </section>
  );
}
export function Changes({ data, subjects }: ReportPage) {
  const rows = data.change4
    .filter((x) => x.n > 0 && x.total > x.n)
    .map((x) => ({
      ...x,
      delta: Math.round(
        100 * (x.good / x.n - (x.allGood - x.good) / (x.total - x.n)),
      ),
    }))
    .sort((a, b) => a.delta - b.delta);
  return (
    <section>
      <h2>同一知识点，前后两期</h2>
      <small>前一期 → 本期 · 正确率变化（百分点）</small>
      {rows.map((x) => (
        <div key={x.s + x.k} className="change13">
          <div>
            {subjects.find((t) => t.s === x.s)?.name} · {x.k}
            <br />
            <small>
              {x.allGood - x.good}/{x.total - x.n} → {x.good}/{x.n}　
              {Math.min(x.total - x.n, x.n) < 5 ? "样本较少" : ""}
            </small>
          </div>
          <b style={{ color: x.delta < 0 ? "#ac492e" : "#537546" }}>
            {x.delta > 0 ? "+" : ""}
            {x.delta}
          </b>
        </div>
      ))}
      {!rows.length && <p>相邻两个周期都练过同一知识点后，这里会显示变化。</p>}
    </section>
  );
}
