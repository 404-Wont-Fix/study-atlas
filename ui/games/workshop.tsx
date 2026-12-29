import { useState } from "react";
import { Cog, Search, BookOpen, Stamp } from "lucide-react";
import { status, type Props } from "./model";
export function Archive({ q }: Props) {
  const [open, set] = useState(q.inspect ?? 0);
  return (
    <div className="catalog12">
      <div className="file12">
        <small>
          馆藏检索　/　{open + 1} · {q.tiles.length}
        </small>
        <h3>{q.cue}</h3>
        <div className="loupe12">
          <Search />
          {[...q.tiles[open]].map((ch, j) => (
            <b key={j} data-error={q.inspect === open && q.word[j] !== ch}>
              {ch}
            </b>
          ))}
        </div>
        <p>
          {q.inspect === open
            ? q.diff
            : "浏览书脊，核对拼写。借助放大镜会记录提示。"}
        </p>
        <button data-lab={"inspect:" + open} disabled={!!q.result}>
          放大核对
        </button>
      </div>
      <div className="books12">
        {q.tiles.map((t, i) => (
          <div key={i} data-open={i === open} onMouseEnter={() => set(i)}>
            <button
              onFocus={() => set(i)}
              onClick={() => set(i)}
              aria-label={"浏览 " + t}
            >
              <BookOpen />
              {t}
            </button>
            <button
              data-lab={"tile:" + i}
              className={status(q, i)}
              disabled={!!q.result}
            >
              借阅
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
export function Factory({ q }: Props) {
  const [part, set] = useState<number | null>(null);
  const i = q.used[0] ?? part,
    v = i == null ? "" : q.tiles[i];
  const output = !v
    ? "···"
    : !q.rule
      ? q.cue.split("___")[0] + v
      : v === "原形"
        ? q.word
        : v === "y → ies"
          ? q.word.replace(/y$/, "") + "ies"
          : q.word + v.slice(2);
  return (
    <div className="engine12">
      <div className="boiler12">
        <Cog />
        <div>
          <small>形态加工车间　/　{q.rule ? "变形" : "拼合"}</small>
          <h3>{q.cue}</h3>
          <output>{output}</output>
        </div>
        <Cog />
      </div>
      <div className="belt12">
        {q.tiles.map((v, j) => (
          <button
            key={j}
            disabled={!!q.result}
            data-drag="1"
            data-lab={"tile:" + j}
            className={status(q, j)}
            onPointerEnter={() => set(j)}
            onFocus={() => set(j)}
          >
            <Cog />
            <b>{v}</b>
          </button>
        ))}
      </div>
      <p>悬停试装 · 拖入车间或点按零件完成加工</p>
    </div>
  );
}
export function Glass({ q }: Props) {
  const c = q.cross,
    used = q.used.map((i) => q.tiles[i]),
    row = (c?.y || 0) + 1;
  return (
    <div className="glass12">
      <h3>{q.meaning}</h3>
      <div
        className="slots pane12"
        style={{
          gridTemplateColumns: "repeat(" + q.word.length + ", minmax(0,1fr))",
          maxWidth: q.word.length * 52,
          ["--cols" as string]: q.word.length,
        }}
      >
        {c &&
          [...c.other].map((l, i) => (
            <b
              key={i}
              style={{ gridColumn: c.at + 1, gridRow: i + 1 }}
              data-joint={i === c.y}
            >
              {l}
            </b>
          ))}
        {[...q.word].map((_, i) => {
          if (c?.at === i) return null;
          const j = c && i > c.at ? i - 1 : i;
          return (
            <button
              key={"cell" + i}
              disabled={!used[j] || !!q.result}
              data-lab={used[j] ? "remove:" + j : undefined}
              style={{ gridColumn: i + 1, gridRow: row }}
            >
              {used[j] || "·"}
            </button>
          );
        })}
      </div>
      <p>
        {c ? "借用金色交点补齐横词" : "把玻璃字片装进空格"} · 点按已装字片可取回
      </p>
      <div className="shards12">
        {q.tiles.map((t, j) => (
          <button
            key={j}
            disabled={q.used.includes(j) || !!q.result}
            data-lab={"tile:" + j}
            data-drag="1"
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Post({ q, index }: Props) {
  const [preview, set] = useState("");
  return (
    <div className="post12">
      <article>
        <Stamp />
        <small>拾页邮政　/　密封件 № {index + 1}</small>
        <h3>
          {q.cue.split("______").map((s, i) => (
            <span key={i}>
              {i > 0 && <u>{q.result ? q.word : preview || "　?　"}</u>}
              {s}
            </span>
          ))}
        </h3>
        <b>{q.result?.ok ? "验讫" : "待修复"}</b>
      </article>
      <div>
        {q.tiles.map((t, i) => (
          <button
            key={i}
            className={status(q, i)}
            disabled={!!q.result}
            data-lab={"tile:" + i}
            data-drag="1"
            onPointerEnter={() => set(t)}
            onFocus={() => set(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <p>将纸条拖入缺口，或点按贴回原文</p>
    </div>
  );
}
