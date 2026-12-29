import { CalendarNotes, type Column } from "./calendar";
import { Review, type ReviewItem } from "../exam/exam";
import { Button } from "../kit/button";
import { Card } from "../kit/card";
import { Badge } from "../kit/badge";
import { Rich } from "../exam/rich";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  ChevronsLeft,
  BookmarkCheck,
  Repeat2,
  ArrowUpRight,
} from "lucide-react";
interface Point {
  category: string;
  k: string;
  n: number;
  good: number;
  guesses: number;
  unknowns: number;
  streak: number;
  goal: number;
}
interface Day {
  day: string;
  stamp: string;
  n: number;
  key: string;
  goal: boolean;
}
export type Study =
  | {
      kind: "calendar";
      month: string;
      offset: number;
      date: string;
      today: string;
      stats: [number, string][];
      days: Day[];
      amount: number;
      column: Column;
    }
  | {
      kind: "mistakes";
      rows: {
        num: string;
        id: string;
        date: string;
        p: string;

        stem: string;
        detail: ReviewItem;
      }[];
    }
  | { kind: "mastery"; rows: Point[] }
  | {
      kind: "course";
      index: number;
      course: {
        s: string;
        name: string;
        goal: number;
        rules: string;
        progress: string;
      };
      tasks: { k: string; due: string; p: string; advice: string }[];
    };
export function StudyView(m: Study) {
  if (m.kind === "calendar")
    return (
      <div className="journal">
        <section className="monthPaper">
          <div className="split">
            <div className="row">
              {[-12, -1, 0, 1, 12].map((n, i) => {
                const Icon = [
                  ChevronsLeft,
                  ChevronLeft,
                  ChevronLeft,
                  ChevronRight,
                  ChevronsRight,
                ][i];
                return n ? (
                  <Button
                    variant="outline"
                    size="icon"
                    key={n}
                    aria-label={["上一年", "上个月", "", "下个月", "下一年"][i]}
                    data-a={"calMove:" + n}
                  >
                    <Icon />
                  </Button>
                ) : (
                  <h2 key={n}>{m.month.replace("-", " / ")}</h2>
                );
              })}
            </div>
            <Button data-a={"calDay:" + m.today}>今天</Button>
          </div>
          <div className="calStats">
            {m.stats.map(([n, label]) => (
              <div key={label}>
                {label}
                <strong>{n}</strong>天
              </div>
            ))}
          </div>
          <div className="week">
            {Array.from("一二三四五六日", (s) => (
              <b key={s}>{s}</b>
            ))}
          </div>
          <div className="dates">
            {Array.from({ length: m.offset }, (_, i) => (
              <i key={i} />
            ))}
            {m.days.map((d, i) => (
              <button
                key={d.day}
                data-a={"calDay:" + d.day}
                className={
                  "dateCell " +
                  d.key +
                  (d.day === m.today ? " isToday" : "") +
                  (d.day > m.today ? " future" : "") +
                  (d.day === m.date ? " picked" : "")
                }
                aria-pressed={d.day === m.date}
                aria-label={
                  d.day + " " + (d.stamp || "未签") + " " + d.n + " 项练习"
                }
              >
                <b>{i + 1}</b>
                {d.stamp && <em>{d.stamp}</em>}
                {d.goal && <i>考</i>}
                {!!d.n && (
                  <span
                    style={{
                      width: Math.min(87, 12 + Math.sqrt(d.n) * 8) + "%",
                    }}
                  />
                )}
              </button>
            ))}
          </div>
          <small>
            签 手动　学 自动　补 补签　考 考试　·　横线表示活跃度，本月{" "}
            {m.amount} 项
          </small>
        </section>
        <CalendarNotes m={m.column} date={m.date} />
      </div>
    );
  if (m.kind === "course")
    return (
      <div className="course10">
        <Card>
          <div className="split">
            <h2>{m.course.name}</h2>
            <div className="row">
              <Button data-a="editSubject">编辑档案</Button>
              <Button variant="ghost" data-a={"removeSubject:" + m.index}>
                删除学科
              </Button>
            </div>
          </div>
          {[
            [m.course.rules, "出卷范围与规则"],
            [m.course.progress, "当前进度"],
          ].map(([value, label]) => (
            <section key={label}>
              <h3>{label}</h3>
              <Rich value={value || "尚未填写"} />
            </section>
          ))}
        </Card>
        <div>
          <Card>
            <Badge>复习目标</Badge>
            <h2>连续通过 {m.course.goal} 轮</h2>
            <p>仅计入有效作答，猜对仍需复习。</p>
            <Button variant="outline" data-a="nav:4">
              查看知识点
              <ArrowUpRight />
            </Button>
          </Card>
          <h3>复习安排</h3>
          {m.tasks.length
            ? m.tasks.map((t, i) => (
                <div key={i} className="line">
                  <div className="split">
                    <b>{t.k}</b>
                    <small>
                      {t.due} · {t.p}
                    </small>
                  </div>
                  <Rich value={t.advice} />
                </div>
              ))
            : "目前没有待办。"}
        </div>
      </div>
    );
  if (m.kind === "mastery")
    return (
      <div className="points10">
        {m.rows.map((p, i) => (
          <Card key={i}>
            <div className="split">
              <Badge variant="outline">{p.category || "未分类"}</Badge>
              <Button variant="ghost" data-a={"classify:" + i}>
                归类
              </Button>
            </div>
            <h3>{p.k}</h3>
            <progress max={p.n || 1} value={p.good} />
            <p>
              正确 {p.good} / {p.n}　猜测 {p.guesses}　不会 {p.unknowns}
            </p>
            <small>
              连续通过 {p.streak} / {p.goal}
            </small>
            <div className="row">
              <Button variant="outline" data-a={"point:" + i}>
                关联作答
              </Button>
              {(p.good < p.n || !!p.guesses) && (
                <Button data-lab={"weakTopic:" + i}>
                  <Repeat2 />
                  定向重练
                </Button>
              )}
            </div>
          </Card>
        ))}
        {!m.rows.length && <p>暂无匹配知识点</p>}
      </div>
    );
  return (
    <div className="mistakes10">
      {m.rows.length ? (
        <div className="split">
          <h2>本页 {m.rows.length} 道待巩固题</h2>
          <Button data-lab="drill">
            <BookmarkCheck />
            先重答，再看解析
          </Button>
        </div>
      ) : (
        <p>没有符合条件的题目</p>
      )}
      {m.rows.map((r, i) => (
        <details key={r.id + "-" + r.num + "-" + i} className="miss">
          <summary>
            <b>#{r.num}</b>
            <span>{r.stem}</span>
            <span>{r.detail.state}</span>
          </summary>
          <div className="inside">
            <div className="split">
              <small>
                {r.p} · {r.date}
              </small>
              <Button variant="outline" data-a={"result:" + r.id}>
                原卷详情
              </Button>
            </div>
            <Review data={r.detail} />
          </div>
        </details>
      ))}
    </div>
  );
}
