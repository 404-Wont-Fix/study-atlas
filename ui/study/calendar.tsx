type Plan = { title: string; day: string };
export type Column = {
  goal?: Plan;
  count: number;
  remaining: string;
  ratio: number;
  future: boolean;
  label: string;
  goals: Plan[];
  lines: [string, string][];
  words?: { n: number; fresh: number };
  duration: string;
  hasData: boolean;
  legacy: boolean;
};
export function CalendarNotes({ m, date }: { m: Column; date: string }) {
  return (
    <div className="dayColumn">
      <section className="goalTicket">
        <div className="split">
          <small>主目标</small>
          <button data-a="calPlans" className="link">
            考试计划 · {m.count}
          </button>
        </div>
        {m.goal ? (
          <>
            <div className="split">
              <b>{m.goal.title}</b>
              <button className="link" data-a={"calDay:" + m.goal.day}>
                {m.goal.day}
              </button>
            </div>
            <strong>{m.remaining}</strong>
            <progress max={100} value={m.ratio} />
          </>
        ) : (
          <button data-a="calNew" className="link">
            ＋ 设置主要考试
          </button>
        )}
      </section>
      <section className="dayNote">
        <div className="split">
          <b>{date}</b>
          {m.future ? (
            <span>未来</span>
          ) : (
            <button data-a="calMark">{m.label}</button>
          )}
        </div>
        {m.goals.map((g, i) => (
          <p key={i}>✦ {g.title}</p>
        ))}
        {m.hasData ? (
          <>
            <h3>{m.duration}</h3>
            {m.lines.map(([k, v], i) => (
              <div key={i} className="split">
                <span>{k}</span>
                <b>{v}</b>
              </div>
            ))}
            {m.words && (
              <p>
                新学 {m.words.fresh} 词 · 再练 {m.words.n - m.words.fresh} 次
              </p>
            )}
            {m.legacy && <small>旧卷停留时间不计入有效时长。</small>}
          </>
        ) : (
          <p>
            {m.future ? "提前安排一场考试。" : "这一天没有可核实的练习记录。"}
          </p>
        )}
        <small>北京时间 · 交卷或同步练习后更新</small>
        <button className="link" data-a="calNew">
          ＋ 在这天安排考试
        </button>
      </section>
    </div>
  );
}
