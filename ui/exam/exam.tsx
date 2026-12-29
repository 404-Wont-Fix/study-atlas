import { Replay } from "./process";
import { Coach, review } from "../coach/coach";
import { memo } from "react";
import { Rich } from "./rich";
import { Button } from "../kit/button";
import { Badge } from "../kit/badge";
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
  fields?: string[];
  options: { key: string; value: string; checked: boolean; voice: boolean }[];
  read: boolean;
  passage: boolean;
  status: string;
  uncertain: string[] | null;
};
export type Exam = {
  kind: "exam";
  questions: Question[];
  note: string;
  at: number;
  count: number;
  one: boolean;
  side: {
    items: { cls: string; label: string; title: string }[];
    done: number;
    clock: string;
    pending: boolean;
    rate: string;
    auto: boolean;
  };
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
  focus?: { score: number; active: string; paused: string; leaves: number };
  details: ReviewItem[];
};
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
        <div className="fields10">
          <div className="fillSet">
            {q.fields.map((v, j) => (
              <label key={j}>
                <b>{String(j + 1).padStart(2, "0")}</b>
                <input
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={120}
                  data-blank={i}
                  data-slot={j}
                  placeholder={"第 " + (j + 1) + " 空"}
                  defaultValue={v}
                  disabled={q.disabled}
                />
                <span className="blankPreview" data-pv={i + ":" + j} />
                <button
                  type="button"
                  className="blankMath"
                  data-mathpad={i + ":" + j}
                  aria-label={"第 " + (j + 1) + " 空数学键盘"}
                  title="数学键盘"
                  disabled={q.disabled}
                >
                  ƒ
                </button>
              </label>
            ))}
            <small>
              按顺序填写 · 支持 LaTeX 实时预览 · 全部填对得分 · 英文不区分大小写
            </small>
          </div>
        </div>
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
      {q.uncertain && (
        <div className="uncertain">
          <small>哪两个选项容易混淆？选填，不改变答案</small>
          <div className="row">
            {q.options.map(({ key }) => (
              <button
                key={key}
                data-key={key}
                data-a={"doubt:" + i}
                className={q.uncertain?.includes(key) ? "active" : ""}
                aria-pressed={q.uncertain?.includes(key)}
                disabled={q.disabled}
              >
                {key}
              </button>
            ))}
            <span>
              {q.uncertain.length === 2
                ? q.uncertain.join(" / ")
                : q.uncertain.length
                  ? "再选一项"
                  : "可跳过"}
            </span>
          </div>
        </div>
      )}
    </section>
  );
});
const Sheet = memo(function Sheet({ data: d }: { data: Exam["side"] }) {
  return (
    <div className="card side">
      <button data-a="answerClose" className="sheetClose">
        收起答题卡
      </button>
      <div className="split">
        <b id="progress">
          已答 {d.done} / {d.items.length}
        </b>
        <b id="clock">{d.clock}</b>
      </div>
      <div id="bar">
        <progress value={d.done} max={d.items.length} />
      </div>
      <small id="saved">✓ 已存本机</small>
      <div className="numbers">
        {d.items.map((x, i) => (
          <button
            key={i}
            className={x.cls}
            title={x.title}
            data-a={"jump:" + i}
          >
            {x.label}
          </button>
        ))}
      </div>
      <small>✓ 已答　… 未填完　? 猜测　× 不会　★ 检查　• 偏慢</small>
      <button data-a="nextTodo" className="link">
        下一道未答
      </button>
      <div className="readCtl">
        <button className="link" data-a="readRate">
          朗读 {d.rate}x
        </button>
        <button className="link" data-a="autoRead">
          自动朗读：{d.auto ? "开" : "关"}
        </button>
      </div>
      <small className="keyHint">
        A–D 选项 · ↑↓ 翻题 · M 标记 · F 草稿 · T 朗读
      </small>
      <button className="scratchOpen" data-a="scratch" disabled={d.pending}>
        草稿纸
      </button>
      <button data-a="submit" className="primary">
        {d.pending ? "重试交卷" : "提交试卷"}
      </button>
      {d.pending && <p>已保留原提交，重试不会重复计分。</p>}
    </div>
  );
});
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
        <div className="turn6">
          {m.count > 1 && (
            <div className="row">
              <button data-a={"turnExam:" + (m.at - 1)} disabled={!m.at}>
                ← 上一{m.one ? "题" : "页"}
              </button>
              <b>
                第 {m.at + 1} / {m.count}
              </b>
              <button
                data-a={"turnExam:" + (m.at + 1)}
                disabled={m.at + 1 >= m.count}
              >
                下一{m.one ? "题" : "页"} →
              </button>
            </div>
          )}
        </div>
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
      <Sheet data={m.side} />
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
        {m.focus && (
          <section className="card focusCard">
            <small>专注度</small>
            <h2>{m.focus.score} 分</h2>
            <progress max={100} value={m.focus.score} />
            <p>
              有效答题 {m.focus.active} · 暂停 {m.focus.paused} · 离开{" "}
              {m.focus.leaves} 次
            </p>
          </section>
        )}
        <Replay key={m.id} id={m.id} />
        {m.details.map((d) => (
          <section key={d.i} className="resultitem" id={"r" + d.i}>
            <Review data={d} />
          </section>
        ))}
        {!m.details.length && <p>没有此类题目</p>}
      </div>
    </div>
  );
}

export type ReviewItem = {
  i: number;
  state: string;
  earned: number;
  points: number;
  flag: boolean;
  material?: string;
  stem: string;
  options: [string, string][];
  chosen: string;
  answer: string;
  pair: string;
  why: string;
  tags: string[];
};
export function Review({ data: d }: { data: ReviewItem }) {
  return (
    <article className="card reviewPaper">
      <div className="split">
        <Badge>{d.state}</Badge>
        <small>
          第 {d.i + 1} 题 · {d.earned} / {d.points} 分 {d.flag ? "★" : ""}
        </small>
      </div>
      {d.material && <Rich value={d.material} />}
      <Rich value={d.stem} />
      {d.options.map(([k, v]) => (
        <div className="row" key={k}>
          <b>{k}</b>
          <Rich value={v} />
        </div>
      ))}
      <div className="inkProof">
        <div>
          <small>你的答案</small>
          <strong>{d.chosen}</strong>
        </div>
        <div>
          <small>标准答案</small>
          <strong>{d.answer}</strong>
        </div>
      </div>
      <Coach
        label="AI 复盘这道题"
        request={review(
          "依据标准答案和解析，给出解题步骤与复练建议，缺失信息不推测",
          [
            "题干 " + d.stem,
            ...d.options.slice(0, 6).map(([k, v]) => k + " " + v),
            "作答 " + d.chosen,
            "标准答案 " + d.answer,
            d.why && "解析 " + d.why,
            d.pair && "犹豫选项 " + d.pair,
          ],
        )}
      />
      {d.pair && <p>曾在 {d.pair} 之间犹豫</p>}
      {d.why && (
        <>
          <h4>解题思路</h4>
          <Rich value={d.why} />
        </>
      )}
      <small>{d.tags.join(" · ")}</small>
    </article>
  );
}
