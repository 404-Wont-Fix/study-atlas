import { MapBook, Recap, type Voyage, type Log } from "./voyage";
import { Garden, type Collection } from "./garden";
import type { ComponentType } from "react";
import type { Props } from "./model";
import { Archive, Glass, Factory, Post } from "./workshop";
import { Court, Story, Town } from "./worlds";
import { Dive, Watch, Station, Stars } from "./signals";
import "./games.css";
const rooms: Record<string, ComponentType<Props>> = {
  choice: Archive,
  chunk: Factory,
  parts: Glass,
  letter: Post,
  court: Court,
  story: Story,
  town: Town,
  dive: Dive,
  speed: Watch,
  radio: Station,
  pairs: Stars,
};
import { Answer } from "./answer";
import parse from "html-react-parser";
type Session = Props & {
  size: number;
  streak: number;
  guide: string;
  pilot: string;
};
function Turn(props: Session) {
  const { q, index, size, streak, guide, pilot } = props;
  const Stage = rooms[q.g],
    done = q.result;
  return (
    <>
      <div className="leg">
        <b>
          {index + 1} / {size}
        </b>
        <progress max={size} value={index + Number(!!done)} />
        <b>✦ 连对 {streak}</b>
      </div>
      <div className="taskBody">
        <div className="pilot">
          {parse(pilot)}
          <span>
            {done
              ? done.ok
                ? q.help
                  ? "下次试着不看提示。"
                  : streak > 1
                    ? "连续答对 " + streak + " 题啦！"
                    : "这封信送到了！"
                : "没关系，结算时可以再练。"
              : guide}
          </span>
        </div>
        <div
          className={
            "apparatus play12 " +
            (done ? (done.ok ? "solved" : "retrying") : "")
          }
        >
          <Stage {...props} />
        </div>
      </div>
      <div className="answerFoot">
        <p id="hintText">{q.tip}</p>
        <Answer q={q} last={index + 1 === size} />
      </div>
    </>
  );
}
import { paint, release } from "../mount";
let host: HTMLElement | undefined;
export function leaveRoom() {
  if (host) release(host);
  host = undefined;
}
export function mountRoom(
  el: HTMLElement,
  p: {
    title: string;
    name: string;
    picture: string;
    turn?: Session;
    voyage?: Voyage;
    log?: Log;
    garden?: Collection;
    html?: string;
  },
) {
  if (host !== el) leaveRoom();
  host = el;
  paint(
    el,
    <>
      <div className="vista">
        {parse(p.picture)}
        <div>
          <small>拾 页　✦　{p.name}</small>
          <h2>{p.title}</h2>
        </div>
        <button type="button" data-lab="close" aria-label="关闭">
          ×
        </button>
      </div>
      <div className="logbook">
        {p.turn ? (
          <Turn key={p.turn.q.id} {...p.turn} />
        ) : p.voyage ? (
          <MapBook {...p.voyage} />
        ) : p.log ? (
          <Recap {...p.log} />
        ) : p.garden ? (
          <Garden {...p.garden} />
        ) : (
          parse(p.html || "")
        )}
        <p role="status" id="practiceNote" />
      </div>
    </>,
  );
}
