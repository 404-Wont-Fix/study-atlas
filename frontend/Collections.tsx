import {
  BookOpen,
  FolderOpen,
  ArrowUpRight,
  Trash2,
  Files,
  ScrollText,
  BookCheck,
  BookmarkCheck,
  GraduationCap,
} from "lucide-react";

type Sheet = {
  id: string;
  index: number;
  title: string;
  course: string;
  version: number;
  category: string;
  stamp: string;
  total: number;
  points: number;
  note: string;
  attempts: number;
  done?: number;
  pending: boolean;
};
type Entry = { id: string; name: string; caption: string; index: number };
type Result = {
  id: string;
  title: string;
  code: string;
  when: string;
  elapsed: string;
  total: number;
  score: number;
};
export type Collection =
  | { kind: "papers"; rows: Sheet[]; total: number; drafts: number }
  | { kind: "directory"; rows: Entry[]; mode: number }
  | { kind: "records"; rows: Result[] };

function Papers({
  rows,
  total,
  drafts,
}: Extract<Collection, { kind: "papers" }>) {
  return (
    <div className="cabinet9">
      <div className="examDoors split">
        <b>
          <Files /> {total} 份试卷　·　{drafts} 份草稿
        </b>
        <div className="row">
          <button data-lab="exam">做题分析与专项复测 ↗</button>
          <button data-lab="handoff7">请 GPT 出卷</button>
        </div>
      </div>
      <div className="paperShelf">
        {rows.map((p) => (
          <article className="folio9" key={p.id}>
            <div className="folioMark">
              <ScrollText />
              <small>{p.course}</small>
            </div>
            <div className="folioBody">
              <small>
                {p.id}　v{p.version}　·　{p.stamp}
              </small>
              <h3>{p.title}</h3>
              <div>
                {p.category}　·　{p.total} 题　·　{p.points} 分
              </div>
              {p.note && (
                <details>
                  <summary>试卷说明</summary>
                  <div className="rich" data-md={p.note}>
                    {p.note}
                  </div>
                </details>
              )}
            </div>
            <div className="folioEnd">
              <small>
                {p.pending
                  ? "等待重试"
                  : p.done != null
                    ? "已答 " + p.done + " / " + p.total
                    : p.attempts
                      ? "已完成 " + p.attempts + " 次"
                      : "待完成"}
              </small>
              {p.done != null && <progress max={p.total} value={p.done} />}
              <div className="row">
                <button
                  className="removePaper"
                  title="删除试卷"
                  aria-label={"删除 " + p.title}
                  data-a={"remove:" + p.index}
                >
                  <Trash2 size={16} />
                </button>
                {!!p.attempts && <button data-a={"past:" + p.id}>历史</button>}
                <button
                  className="primary mButton mSolid"
                  data-a={"start:" + p.id}
                >
                  {p.done != null
                    ? "继续答题"
                    : p.attempts
                      ? "再做一次"
                      : "开始答题"}
                </button>
              </div>
            </div>
          </article>
        ))}
        {!rows.length && (
          <div className="blank9">
            <Files />
            没有匹配的试卷<button data-a="nav:0">返回学习桌出卷</button>
          </div>
        )}
      </div>
    </div>
  );
}
function Directory({ rows, mode }: Extract<Collection, { kind: "directory" }>) {
  const Icon =
    mode === 3 ? BookmarkCheck : mode === 4 ? GraduationCap : FolderOpen;
  return (
    <div className="dir9">
      {rows.map((r) => (
        <article key={r.id}>
          <button className="file9" data-a={"openSubject:" + r.index}>
            <Icon />
            <span>
              <b>{r.name}</b>
              <small>{r.caption}</small>
            </span>
            <ArrowUpRight />
          </button>
          {mode === 6 && (
            <button
              title="删除学科"
              aria-label={"删除学科 " + r.name}
              data-a={"removeSubject:" + r.index}
            >
              <Trash2 size={16} />
            </button>
          )}
        </article>
      ))}
      {!rows.length && <button data-a="newSubject">创建学科</button>}
    </div>
  );
}
export function CollectionPage(m: Collection) {
  if (m.kind === "papers") return <Papers {...m} />;
  if (m.kind === "directory") return <Directory {...m} />;
  return (
    <section className="journal9">
      {m.rows.map((r) => (
        <button key={r.id} data-a={"result:" + r.id}>
          <BookCheck />
          <span>
            <b>{r.title}</b>
            <small>
              {r.code}　·　{r.when}　·　{r.elapsed}
            </small>
          </span>
          <strong>
            {r.score} / {r.total}
          </strong>
          <ArrowUpRight />
        </button>
      ))}
      {!m.rows.length && (
        <div className="blank9">
          <BookOpen />
          没有匹配的交卷记录<button data-a="nav:1">浏览试卷夹</button>
        </div>
      )}
    </section>
  );
}
