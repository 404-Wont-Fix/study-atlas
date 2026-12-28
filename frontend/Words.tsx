import { BookOpen, Clock3, Compass, Leaf, Target } from "lucide-react";
interface Plan {
  new: { target: number; shortfall: number };
  counts: { new: number; review: number; weak: number; context: number };
  due: { coreBacklog: number; auxBacklog: number };
  estimatedMinutes: number;
  budget: { minutes: number; insufficient: boolean; requiredMinutes: number };
  suggestReview: boolean;
}
export interface Words {
  kind: "words";
  day: string;
  done: number;
  old: number;
  goal: number;
  review: number;
  action: string;
  explicit: boolean;
  fresh: boolean;
  paused: boolean;
  folio: boolean;
  auto: boolean;
  summary: {
    total: number;
    fresh: number;
    weak: number;
    due: number;
    recent: { word: string }[];
    plan?: Plan;
  };
  gates: string;
}
function Meter({
  n,
  target,
  title,
}: {
  n: number;
  target: number;
  title: string;
}) {
  return (
    <div>
      <small>
        {title}
        {n > target ? " · 超额 " + (n - target) : ""}
      </small>
      <b>
        {n} <sup>/ {target}</sup>
      </b>
      <div className="bar">
        <i
          style={{
            width: (target ? Math.min(100, (n * 100) / target) : 100) + "%",
          }}
        />
      </div>
    </div>
  );
}
export function WordDesk(m: Words) {
  const s = m.summary,
    p = s.plan;
  const routes = [
    {
      id: "fresh",
      name: "初见新词",
      n: s.fresh,
      tip: "今日录入优先",
      Icon: Leaf,
    },
    { id: "due", name: "到期复习", n: s.due, tip: "按等待时间", Icon: Clock3 },
    {
      id: "weak",
      name: "薄弱强化",
      n: s.weak,
      tip: "追踪失误和提示",
      Icon: Target,
    },
    {
      id: "all",
      name: "自由练习",
      n: s.total,
      tip: "从整个词库挑选",
      Icon: Compass,
    },
  ];
  return (
    <section className="depot5 departure9">
      <article>
        <div className="sky5">
          <i />
          <span>✦</span>
          <span>✧</span>
        </div>
        <div className="dispatch5">
          <small>拾 页 夜 航　　 WORDS　 /　{m.day}</small>
          <h2>
            {m.paused
              ? "上次的灯还亮着"
              : !s.total
                ? "翻开第一张词卡"
                : m.fresh
                  ? "从新词出发"
                  : s.due
                    ? "到复习时间了"
                    : "重温学过的词"}
          </h2>
          <p>
            {m.paused
              ? "已保留上次的练习位置"
              : !s.total
                ? "词库为空，添加单词后即可学习"
                : m.fresh
                  ? "今日未学优先　·　初识 → 匹配 → 拼写 → 听写"
                  : "仅复习已学词　·　到期优先，再练薄弱能力"}
          </p>
          {p && (
            <details className="plan9">
              <summary>
                今日计划　{p.counts.new}/{p.new.target} 新词 · {p.counts.review}{" "}
                复习 · 预计 {p.estimatedMinutes} 分钟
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
          <div className="row">
            {m.paused ? (
              m.folio ? (
                <>
                  <button data-a="fxResume" className="primary">
                    继续本轮 →
                  </button>
                  <button data-a="fxEnd">提前结算</button>
                </>
              ) : (
                <>
                  <button data-a="libResume" className="primary">
                    继续上次练习 →
                  </button>
                  <button data-a="libEnd">结束本轮</button>
                  <small>编辑或删除本轮词条前请先结束练习。</small>
                </>
              )
            ) : s.total ? (
              <>
                <button className="primary" data-a="wcStart">
                  {m.action} →
                </button>
                <button data-a="nxPlan">按今日计划开始</button>
                {p?.suggestReview && (
                  <button data-a="nxReviewFirst">积压较多 · 先复习</button>
                )}
              </>
            ) : (
              <button className="primary" data-a="wcAdd">
                添加第一个词
              </button>
            )}
            {(!m.paused || m.folio) && (
              <button data-a="fxPlan">自定路线</button>
            )}
            {!m.paused && m.explicit && (
              <button data-a="nxDefault">默认方案</button>
            )}
          </div>
        </div>
        <div className="ticket5">
          <small>BOARDING PASS　 /　{m.day}</small>
          <Meter title="今日新接触" n={m.done} target={m.goal} />
          <Meter title="今日复习" n={m.old} target={m.review} />
          <div className="barcode5" />
        </div>
      </article>
      <div className="nlGates" dangerouslySetInnerHTML={{ __html: m.gates }} />
      <section>
        <div>
          <h3>{m.paused ? "结束本轮后可切换路线" : "选择一条路线"}</h3>
          {routes.map(({ id, name, n, tip, Icon }) => (
            <button
              key={id}
              className="line5"
              data-a={"nxRoute:" + id}
              disabled={m.paused}
            >
              <i>
                <Icon size={20} />
              </i>
              <b>{name}</b>
              <small>{tip}</small>
              <strong>{n}　↗</strong>
            </button>
          ))}
        </div>
        <div className="lexicon5">
          <small>随身词典　/　LEXICON</small>
          <h2>
            {s.total} <small>个词条</small>
          </h2>
          <button data-a="fxLibrary" className="primary">
            <BookOpen size={18} />
            个人词库 →
          </button>
          <p>最近学过</p>
          <b>
            {s.recent?.map((w) => w.word).join(" · ") || "翻开第一张单词卡吧"}
          </b>
        </div>
      </section>
      <div className="split">
        <div className="row">
          <button data-a="wcAdd">手动加词</button>
          <button data-a="wcPrompt">复制加词指令</button>
        </div>
        <div className="row">
          <button className="link" data-a="libSpeak">
            自动读 · {m.auto ? "开" : "关"}
          </button>
          <button className="link" data-a="nav:5">
            学习轨迹 ↗
          </button>
        </div>
      </div>
    </section>
  );
}
