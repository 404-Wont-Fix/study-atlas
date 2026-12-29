import { useState } from "react";
import parse from "html-react-parser";
type Word = { word: string; meaning: string; mastery: number };
export type Collection = {
  words: Word[];
  level: number;
  marks: Record<string, boolean>;
  realms: Record<string, string[]>;
  flower: (rank: number, i: number) => string;
};
const levels = [
  "未学",
  "已接触",
  "初步认识",
  "稳定识别",
  "语境掌握",
  "主动回忆",
];
export function Garden({ words, level, marks, realms, flower }: Collection) {
  const [count, more] = useState(48);
  const list = words
    .map((w, i) => ({ w, i }))
    .filter(({ w }) => level < 0 || Number(w.mastery || 0) === level);
  const names = Object.keys(realms);
  return (
    <>
      <details className="stamps8">
        <summary>
          我的收藏　·　已独立完成 {names.filter((k) => marks[k]).length} /{" "}
          {names.length} 个场景
        </summary>
        <div className="badges7">
          {names.map((k) => (
            <span key={k} className={marks[k] ? "lit" : ""}>
              {marks[k] ? "✦" : "◇"} {realms[k][0]}
            </span>
          ))}
        </div>
      </details>
      <nav className="levels8">
        {["全部", ...levels].map((s, i) => (
          <button
            key={i}
            data-lab={"level7:" + (i - 1)}
            aria-pressed={level === i - 1}
          >
            {i ? "L" + (i - 1) + " " : ""}
            {s}
          </button>
        ))}
      </nav>
      <p>当前筛选 {list.length} 词。植物随掌握等级生长，点开查看各项能力。</p>
      <div className="trees7">
        {list.slice(0, count).map(({ w, i }) => (
          <button key={i} data-lab={"plant7:" + i}>
            <i>{parse(flower(+w.mastery || 0, i))}</i>
            <b data-long={w.word.length > 11 ? "" : undefined}>{w.word}</b>
            <small>
              L{w.mastery || 0} · {w.meaning}
            </small>
          </button>
        ))}
      </div>
      {list.length > count && (
        <button onClick={() => more(count + 48)}>
          再看 {Math.min(list.length - count, 48)} 词
        </button>
      )}
    </>
  );
}
