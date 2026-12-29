import { Machine } from "../vocabulary/machine";
import { paint } from "../mount";
import { Answer } from "./answer";
import type { Puzzle } from "./model";
type Print = { q: Puzzle; index: number; size: number; sound: boolean };
export function press(el: HTMLElement, { q, index, size, sound }: Print) {
  const done = !!q.result;
  paint(
    el,
    <>
      <header className="twHead">
        <b>
          ✦　机械打字机 <small>TYPE ROOM</small>
        </b>
        <span>
          字母拼图　{index + 1} / {size}
        </span>
        <div>
          <button data-lab="twSound">{sound ? "音效开" : "音效关"}</button>
          <button data-lab="close" aria-label="关闭">
            ×
          </button>
        </div>
      </header>
      <Machine
        puzzle={q}
        m={{
          word: q.word,
          meaning: q.meaning,
          locked: done,
          ok: !!q.result?.ok,
          blocked: false,
          typed: {},
          text: q.used.map((i) => q.tiles[i]).join(""),
          bad: [],
          listen: false,
        }}
      />
      <footer className="answerFoot twFoot">
        <p id="hintText">{q.tip}</p>
        {done ? (
          <Answer q={q} last={index + 1 === size} />
        ) : (
          <>
            <span>拖动字粒或敲亮键拼词，回车或拨杆交卷</span>
            <div className="deckActions">
              <button data-lab="hint">提示</button>
              <button data-lab="skip">记不得了</button>
              <button data-lab="undo" disabled={!q.used.length}>
                撤回
              </button>
            </div>
          </>
        )}
      </footer>
      <p role="status" id="practiceNote" />
    </>,
  );
}
