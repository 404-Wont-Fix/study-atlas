import {
  BookMarked,
  Bookmark,
  History,
  Languages,
  Trash2,
  Paperclip,
  ArrowRight,
} from "lucide-react";
import { Button } from "../kit/button";
import { Badge } from "../kit/badge";
import { Card } from "../kit/card";
import { Rich } from "../exam/rich";
import type { Paper, Subject } from "../index";
export type Desk = {
  kind: "desk";
  next?: Paper;
  done?: number;
  subject: string;
  english: boolean;
  drafts: number;
  subjects: (Subject & { pending: number; index: number })[];
  slip: Slip | null;
  history: { id: string; title: string; note: string; score: string }[];
};
export type Shelf = {
  kind: "shelf";
  total: number;
  rows: (Paper & {
    stamp: string;
    score: number;
    subject: string;
    index: number;
    type: string;
    times: number;
    done?: number;
    pending: boolean;
    note: string;
    v: number;
  })[];
};
export type Directory = {
  kind: "directory";
  mode: number;
  rows: { name: string; caption: string; index: number }[];
};
export type HistoryList = {
  kind: "log";
  rows: { id: string; title: string; note: string; grade: string }[];
};
function CompassRose() {
  return (
    <svg className="rose10" viewBox="-160 -160 320 320" aria-hidden="true">
      <circle r="145" fill="#c19b5a" stroke="#704923" strokeWidth="5" />
      <circle r="136" fill="#fff1c9" stroke="#885f32" strokeWidth="3" />
      {Array.from({ length: 72 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${i * 5})`}
          d={"M0 -131v" + (i % 3 ? 6 : 13)}
          stroke="#8c703d"
          strokeWidth={i % 3 ? 1 : 3}
        />
      ))}
      {[115, 84, 54, 32].map((r) => (
        <circle
          key={r}
          r={r}
          fill="none"
          stroke="#967139"
          strokeDasharray={r === 84 ? "2 3" : ""}
        />
      ))}
      {["N", "E", "S", "W"].map((s, i) => (
        <text
          key={s}
          textAnchor="middle"
          transform={`rotate(${i * 90})`}
          y="-91"
          fontSize="23"
          fill="#865134"
        >
          {s}
        </text>
      ))}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => (
        <g key={a} transform={`rotate(${a}) scale(${i % 2 ? 0.72 : 1})`}>
          <path d="M0-85L17-17 0 0-17-17Z" fill="#c3ac76" stroke="#86572b" />
          <path d="M0-85L17-17 0 0Z" fill="#725937" />
        </g>
      ))}
      <g className="needle">
        <path
          d="M0-107L15 0 0 107-15 0Z"
          fill="#566b59"
          stroke="#543918"
          strokeWidth="2"
        />
        <path d="M0-107L15 0H-15Z" fill="#c05023" />
        <path d="M0-107L-15 0 0 107Z" fill="#fff" opacity=".35" />
      </g>
      <circle r="11" fill="#f2c45e" stroke="#704923" strokeWidth="5" />
    </svg>
  );
}
export function Dashboard(m: Desk) {
  const p = m.next;
  return (
    <div className="desk10">
      <section className="today10 daySheet">
        <div className="todayCopy">
          <Badge>
            {m.done != null ? "继续上次练习" : "今日学习"}　·　
            {m.subject || "自由计划"}
          </Badge>
          <h2>{p?.title || "今天，想学点什么？"}</h2>
          <p>
            {p
              ? m.done != null
                ? "已答 " + m.done + " / " + p.n + " 题"
                : "共 " + p.n + " 道题，进度自动保存"
              : "在出卷便笺里选好范围，复制指令给 AI。"}
          </p>
          <div className="row">
            <Button size="lg" data-a={p ? "start:" + p.p : "refresh"}>
              {p ? (m.done != null ? "继续答题" : "开始答题") : "查收试卷"}
              <ArrowRight />
            </Button>
            {m.english && (
              <Button size="lg" variant="outline" data-a="nav:10">
                <Languages />
                记单词
              </Button>
            )}
          </div>
        </div>
        <button
          className="map10"
          title="查看学习轨迹"
          aria-label="查看学习轨迹"
          data-a="nav:5"
        >
          <CompassRose />
        </button>
      </section>
      <section className="shelf10">
        <div className="split">
          <h2>我的书架</h2>
          <Button variant="ghost" data-a="nav:6">
            学科档案 ↗
          </Button>
        </div>
        <div className="volumes">
          {m.subjects.map((s) => (
            <button key={s.s} data-a={"subject:" + s.index}>
              <Bookmark />
              <strong>{s.name}</strong>
              <small>{s.pending ? s.pending + " 份待完成" : "暂无待办"}</small>
            </button>
          ))}
          {!m.subjects.length && (
            <Button data-a="newSubject">创建第一门学科</Button>
          )}
        </div>
        <div className="split">
          <h2>最近交卷</h2>
          <div className="row">
            <Button variant="ghost" data-a="draftlist">
              草稿 · {m.drafts}
            </Button>
            <Button variant="ghost" data-a="nav:2">
              全部记录 ↗
            </Button>
          </div>
        </div>
        <div className="records10">
          {m.history.length ? (
            m.history.map((x) => (
              <div key={x.id} className="split line">
                <div>
                  <b>{x.title}</b>
                  <br />
                  <small>{x.note}</small>
                </div>
                <div className="row">
                  <b>{x.score}</b>
                  <Button variant="outline" data-a={"result:" + x.id}>
                    查看结果
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <p>交卷后可从这里回看每题解析。</p>
          )}
        </div>
      </section>
      {m.slip && (
        <div className="slip10">
          <Note {...m.slip} />
        </div>
      )}
    </div>
  );
}
export function Papers(m: Shelf) {
  return (
    <div className="papers10">
      <div className="split">
        <strong>{m.total} 份试卷</strong>
        <div className="row">
          <Button variant="outline" data-lab="exam">
            专项复测
          </Button>
          <Button data-lab="handoff7">请 GPT 出卷</Button>
        </div>
      </div>
      {m.rows.map((p) => (
        <Card key={p.p}>
          <div className="split">
            <Badge>{p.subject}</Badge>
            <small>
              {p.p}　v{p.v} · {p.stamp}
            </small>
          </div>
          <h2>{p.title}</h2>
          <p>
            {p.type} · {p.n} 题 · {p.score} 分
          </p>
          {p.note && (
            <details>
              <summary>试卷说明</summary>
              <Rich value={p.note} />
            </details>
          )}
          {p.done != null && <progress max={p.n} value={p.done} />}
          <div className="split">
            <small>
              {p.pending
                ? "等待重试"
                : p.done != null
                  ? "已答 " + p.done + " / " + p.n
                  : p.times
                    ? "已完成 " + p.times + " 次"
                    : "待完成"}
            </small>
            <div className="row">
              <Button
                variant="ghost"
                size="icon"
                aria-label="删除试卷"
                data-a={"remove:" + p.index}
              >
                <Trash2 />
              </Button>
              {!!p.times && (
                <Button variant="outline" data-a={"past:" + p.p}>
                  历史
                </Button>
              )}
              <Button data-a={"start:" + p.p}>
                {p.done != null
                  ? "继续答题"
                  : p.times
                    ? "再做一次"
                    : "开始答题"}
                <ArrowRight />
              </Button>
            </div>
          </div>
        </Card>
      ))}
      {!m.rows.length && <p>没有匹配的试卷</p>}
    </div>
  );
}
export function Entries(m: Directory | HistoryList) {
  if (m.kind === "log")
    return (
      <div className="log10">
        {m.rows.map((r) => (
          <button key={r.id} data-a={"result:" + r.id}>
            <History />
            <span>
              {r.title}
              <small>{r.note}</small>
            </span>
            <b>{r.grade}</b>
            <ArrowRight />
          </button>
        ))}
        {!m.rows.length && <p>尚无符合条件的交卷记录。</p>}
      </div>
    );
  return (
    <div className="files10">
      {m.rows.map((r) => (
        <section key={r.index}>
          <button data-a={"openSubject:" + r.index}>
            <BookMarked />
            <span>
              {r.name}
              <small>{r.caption}</small>
            </span>
            <ArrowRight />
          </button>
          {m.mode === 6 && (
            <Button
              variant="ghost"
              aria-label="删除学科"
              data-a={"removeSubject:" + r.index}
            >
              <Trash2 />
            </Button>
          )}
        </section>
      ))}
      {!m.rows.length && <Button data-a="newSubject">创建学科</Button>}
    </div>
  );
}
type Slip = {
  subjects: { name: string; s: string }[];
  sub: string;
  kind: string;
  num: string;
  count: string;
  text: string;
  http: boolean;
  help: string;
};
function Note(m: Slip) {
  return (
    <section className="slip">
      <Paperclip className="clip" color="#b04320" />
      <small className="mono">REQUEST　/　01</small>
      <h2>出卷便笺</h2>
      <div className="routePick" role="group" aria-label="AI 连接方式">
        <button data-a="route:plugin" aria-pressed={!m.http}>
          Cloudflare 插件
        </button>
        <button data-a="route:http" aria-pressed={m.http}>
          API 直连
        </button>
      </div>
      <label>
        学科{" "}
        <select id="reqSub" defaultValue={m.sub}>
          {m.subjects.map((x) => (
            <option key={x.s} value={x.s}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        训练方向{" "}
        <select id="reqKind" defaultValue={m.kind}>
          {[
            "综合复习",
            "填空练习",
            "混合题型",
            "专项强化",
            "错题复测",
            "阶段测验",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label>
        数量{" "}
        <span className="row">
          <select id="reqNum" aria-label="套数" defaultValue={m.num}>
            {[1, 2, 3, 4, 5].map((x) => (
              <option key={x} value={x}>
                {x} 套
              </option>
            ))}
          </select>
          <select id="reqCount" aria-label="每套题量" defaultValue={m.count}>
            {[5, 8, 10, 15, 20, 30, 50, 80, 100, 150, 200, 300, 400].map(
              (x) => (
                <option key={x} value={x}>
                  {x} 题 / 套
                </option>
              ),
            )}
          </select>
        </span>
      </label>
      <textarea
        id="scope"
        rows={2}
        maxLength={1200}
        placeholder="补充范围，例如只考前两课，不加新词"
        defaultValue={m.text}
      />
      <Button data-a="request" className="primary">
        复制出卷指令
      </Button>
      <small id="slipHelp">{m.help}</small>
    </section>
  );
}
