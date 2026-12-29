import parse from "html-react-parser";
import type { Puzzle } from "./model";
type Island = {
  id: string;
  art: string;
  label: string;
  caption: string;
  lit: boolean;
};
export type Voyage = {
  islands: Island[];
  extra: Island[];
  focus: boolean;
  limit: number;
  confirm: boolean;
  resume?: { title: string; done: number; size: number };
};
export function MapBook({
  islands,
  extra,
  focus,
  limit,
  confirm,
  resume,
}: Voyage) {
  return (
    <>
      <div className="routeHead">
        <b>
          航海印章　{islands.filter((x) => x.lit).length} / {islands.length}
        </b>
        <button data-lab="report">学习分析 ↗</button>
      </div>
      <div className="isles">
        {islands.map((x, i) => (
          <button className="land" data-lab={"play:" + x.id} key={x.id}>
            {parse(x.art)}
            <span>
              <b>{x.label}</b>
              <em>{x.caption}　↗</em>
            </span>
            <i>{x.lit ? "✓" : "0" + (i + 1)}</i>
          </button>
        ))}
      </div>
      <button data-lab="play:auto" className="solid full">
        ✦　{focus ? "用选中的词出发" : "薄弱词混合练习"}　→
      </button>
      <div className="extra7">
        {extra.map((x) => (
          <button data-lab={"play:" + x.id} key={x.id}>
            {parse(x.art)}
            <b>{x.label}</b>
            <small>{x.caption}</small>
          </button>
        ))}
        <button data-lab="garden">❧　词汇花园 · 收藏</button>
      </div>
      <p className="caption">法庭、小镇和故事使用分级短篇，可能出现新词。</p>
      <p className="caption">
        每轮最多 {limit} 题，独立答对即可在本机集章。练习不影响复习时间。
      </p>
      {(resume || confirm) && (
        <div
          className="resumeSheet"
          role="dialog"
          aria-modal="true"
          aria-label={confirm ? "放弃这轮航程" : "未完成的航程"}
        >
          <section>
            <button
              className="resumeClose"
              data-lab={confirm ? "menu" : "close"}
              aria-label={confirm ? "保留进度" : "关闭拾光群岛"}
            >
              ×
            </button>
            <small>未完成的航程</small>
            <h3>{confirm ? "放弃这轮航程？" : resume?.title}</h3>
            <p>
              {confirm
                ? "已同步的作答保留，未同步的进度会丢失。"
                : `已完成 ${resume?.done} / ${resume?.size}　·　进度保存在本机`}
            </p>
            <div className="sheetActions">
              {confirm ? (
                <>
                  <button data-lab="menu" className="solid">
                    保留进度
                  </button>
                  <button data-lab="abandon">放弃本轮</button>
                </>
              ) : (
                <>
                  <button data-lab="discard">放弃本轮</button>
                  <button data-lab="resume" className="solid">
                    继续航程 →
                  </button>
                </>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
export type Log = {
  queue: Puzzle[];
  points: number;
  earned: string[];
  pilot: string;
  again: string;
};
export function Recap({ queue, points, earned, pilot, again }: Log) {
  const miss = queue.length - points;
  return (
    <>
      <div className="summary">
        {parse(pilot)}
        <b>
          {points} / {queue.length}
        </b>{" "}
        独立答对
        <p>
          {earned.length
            ? "本轮印章　" + earned.join(" · ")
            : "跟着提示练过的词，再独立试一次。"}
        </p>
      </div>
      {queue.map((q) => (
        <div className="reviewLine" key={q.id}>
          <b>{q.left ? "中英配对" : q.word}</b>
          <span>
            {q.g === "sentence"
              ? q.target.join(" ")
              : q.left
                ? (q.target as unknown as string[][])
                    .map((row) => row.join(" · "))
                    .join("，")
                : q.meaning}
          </span>
          <em>{!q.result?.ok ? "再练" : q.help ? "有辅助" : "✓ 独立"}</em>
        </div>
      ))}
      <div className="deckActions">
        <button data-lab={miss ? "retry" : again} className="solid">
          {miss ? "重练这 " + miss + " 题 →" : "再来一轮 →"}
        </button>
        <button data-lab="menu">返回群岛</button>
        <button data-lab="report">看分析</button>
      </div>
    </>
  );
}
