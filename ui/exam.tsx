import { memo } from "react";
import { Button } from "./kit/button";
import { Badge } from "./kit/badge";
import { Bookmark, Volume2 } from "lucide-react";
export type Question = {
  i: number;
  active: boolean;
  flag: boolean;
  disabled: boolean;
  type: string;
  multi: boolean;
  pts: number;
  material?: string;
  stem: string;
  fields?: string;
  options: { key: string; value: string; checked: boolean; voice: boolean }[];
  read: boolean;
  passage: boolean;
  status: string;
  uncertain: string;
};
export type Exam = {
  kind: "exam";
  questions: Question[];
  note: string;
  pager: string;
  side: string;
};
export type Result = {
  kind: "result";
  score: number;
  total: number;
  ratio: string;
  time: string;
  tallies: [string, number][];
  entries: { num: number; state: string; title: string }[];
  changes: string[];
  paper: string;
  subject: string;
  id: string;
  errors: boolean;
  focus: string;
  details: { i: number; html: string }[];
};
function Rich({ value }: { value: string }) {
  return (
    <div className="rich" data-md={value}>
      {value}
    </div>
  );
}
function Voice({ i, id, title }: { i: number; id: string; title: string }) {
  return (
    <button
      className="read6"
      data-a={"vxExam:" + i}
      data-read={id}
      aria-label={"朗读" + title}
    >
      <Volume2 size={17} />
      <span>{title}</span>
    </button>
  );
}
const Item = memo(function Item({ q }: { q: Question }) {
  const i = q.i;
  return (
    <section
      className="card question"
      id={"q" + i}
      data-now={q.active ? "" : undefined}
    >
      <div className="split">
        <div className="row">
          <b className="serial6">{String(i + 1).padStart(2, "0")}</b>
          <Badge variant="outline">{q.type}</Badge>
          <small>{q.pts} 分</small>
          {q.read && <Voice i={i} id="stem" title="题干" />}
        </div>
        <Button
          variant={q.flag ? "default" : "outline"}
          size="sm"
          data-a={"flag:" + i}
          disabled={q.disabled}
        >
          <Bookmark fill={q.flag ? "currentColor" : "none"} />
          待检查
        </Button>
      </div>
      {q.material && (
        <div className="material">
          {q.passage && <Voice i={i} id="passage" title="材料" />}
          <Rich value={q.material} />
        </div>
      )}
      <div className="stem6">
        <Rich value={q.stem} />
      </div>
      {q.fields ? (
        <div
          className="fields10"
          dangerouslySetInnerHTML={{ __html: q.fields }}
        />
      ) : (
        q.options.map((x) => (
          <div className="choice6" key={x.key}>
            <label className="option">
              <input
                disabled={q.disabled}
                type={q.multi ? "checkbox" : "radio"}
                name={"opt" + i}
                data-i={i}
                value={x.key}
                defaultChecked={x.checked}
              />
              <b>{x.key}</b>
              <Rich value={x.value} />
            </label>
            {x.voice && <Voice i={i} id={x.key} title={x.key} />}
          </div>
        ))
      )}
      <footer>
        <div className="row">
          {[
            ["unknown", "这道题我不会"],
            ["guessed", "有印象，是猜的"],
            ["clear", "清空"],
          ].map(([a, t]) => (
            <Button
              key={a}
              variant={
                q.status === a ? "default" : a === "clear" ? "ghost" : "outline"
              }
              data-a={a + ":" + i}
              disabled={q.disabled}
            >
              {t}
            </Button>
          ))}
        </div>
      </footer>
      {q.uncertain && <div dangerouslySetInnerHTML={{ __html: q.uncertain }} />}
    </section>
  );
});
const Static = memo(({ html, cls }: { html: string; cls: string }) => (
  <div className={cls} dangerouslySetInnerHTML={{ __html: html }} />
));
const identities = new WeakMap<Question, number>();
let serial = 0;
function itemKey(q: Question) {
  if (!identities.has(q)) identities.set(q, ++serial);
  return identities.get(q);
}
export function ExamView({ model: m }: { model: Exam }) {
  return (
    <div className="exam">
      <div className="examHead">
        <Static cls="turn6" html={m.pager} />
        {m.note && (
          <details>
            <summary>试卷说明</summary>
            <Rich value={m.note} />
          </details>
        )}
      </div>
      <div className="stack">
        {m.questions.map((q) => (
          <Item key={itemKey(q)} q={q} />
        ))}
      </div>
      <Static cls="card side" html={m.side} />
      <div className="sheetBack" data-a="answerClose" aria-hidden="true" />
    </div>
  );
}
export function Score(m: Result) {
  return (
    <div className="scoreLayout">
      <section className="card receipt">
        <Badge>本卷成绩</Badge>
        <div className="totalInk">
          {m.score}
          <small> / {m.total}</small>
        </div>
        <progress max={m.total || 1} value={m.score} />
        <div className="split">
          <b>得分率 {m.ratio}</b>
          <small>{m.time}</small>
        </div>
        <div className="tally">
          {m.tallies.map(([name, n]) => (
            <div key={name}>
              {name}
              <b>{n}</b>
            </div>
          ))}
        </div>
        <div className="numbers">
          {m.entries.map((e, i) => (
            <button
              key={i}
              data-a={"locate:" + i}
              className={e.state}
              title={e.title}
            >
              {e.num}
            </button>
          ))}
        </div>
        {m.changes.map((x, i) => (
          <p key={i}>{x}</p>
        ))}
        <Button variant="outline" data-a={"start:" + m.paper}>
          再做一次
        </Button>
        <div className="examDoors">
          {m.errors && (
            <Button data-s={m.subject} data-lab={"fix7:" + m.id}>
              本卷错题复练
            </Button>
          )}
          <Button variant="outline" data-lab="exam">
            做题分析
          </Button>
          <Button
            variant="outline"
            data-lab="handoff7"
            data-attempt={m.id}
            data-s={m.subject}
          >
            请 GPT 复盘
          </Button>
        </div>
      </section>
      <div className="stack">
        <Static cls="focus10" html={m.focus} />
        {m.details.map((d) => (
          <section
            key={d.i}
            className="resultitem"
            id={"r" + d.i}
            dangerouslySetInnerHTML={{ __html: d.html }}
          />
        ))}
        {!m.details.length && <p>没有此类题目</p>}
      </div>
    </div>
  );
}
