import { memo } from "react";
import { TrainFront, Volume2, Undo, Lightbulb, X, Check } from "lucide-react";
import parse from "html-react-parser";
import type { Puzzle } from "./model";
import { paint } from "../mount";
type Carriage = Puzzle & {
  switchRail?: boolean;
  hold?: number;
  repaired?: boolean;
  aiRetry?: boolean;
  synced?: boolean;
};
type Train = {
  q: Carriage;
  index: number;
  streak: number;
  stations: string[];
  sky: string;
  engine: string;
  smoke: string;
  bad: number;
  tip: string;
};
const Sky = memo(({ svg }: { svg: string }) => (
  <div className="nlWorld">{parse(svg)}</div>
));
const Loco = memo(({ engine, smoke }: { engine: string; smoke: string }) => (
  <div className="nlLoco">
    <div>{parse(smoke)}</div>
    {parse(engine)}
  </div>
));
const pad = (v: number) => String(v).padStart(2, "0");
function View({
  q,
  index,
  streak,
  stations,
  sky,
  engine,
  smoke,
  bad,
  tip,
}: Train) {
  const m = q.used.length,
    n = q.target.length,
    ready = m === n,
    done = q.result,
    ok = done?.ok,
    place = stations[index];
  const car = (id: number, pos = -1) => {
    const joined = pos >= 0;
    return (
      <button
        type="button"
        key={id}
        data-lab={joined ? "remove:" + pos : "tile:" + id}
        className={[
          "nlCar",
          "tint" + (id % 4),
          joined && q.switchRail && q.hold === pos ? "held10" : "",
          joined && pos === bad ? "fault" : "",
        ].join(" ")}
        data-wagon={id}
        aria-label={(joined ? "拆下" : "连接") + " " + q.tiles[id]}
        disabled={!!done}
        data-rail={done ? undefined : "car"}
      >
        <i />
        {joined && <span className="coupler10">{pos + 1}</span>}
        <strong>{q.tiles[id]}</strong>
        <b />
        <b />
      </button>
    );
  };
  return (
    <>
      <div className="nlView" data-stop={place}>
        <header>
          <div className="nlLogo">
            <i>
              <TrainFront size={20} />
            </i>
            <div>
              <strong>星轨列车</strong>
              <small>THE NIGHT LINE</small>
            </div>
          </div>
          <div className="nlRoute">
            <strong>
              {place}　/　{pad(index + 1)} · {pad(stations.length)}
            </strong>
            <div>
              {stations.map((s, j) => (
                <i
                  key={j}
                  className={j < index ? "past" : j === index ? "here" : ""}
                  title={s}
                />
              ))}
            </div>
          </div>
          <div className="nlExit">
            <span>
              ✦　连对 <b className="nlCount">{streak}</b>
            </span>
            <button data-lab="close" aria-label="暂停并退出">
              <X size={20} />
            </button>
          </div>
        </header>
        <div className="nlTask">
          <div>✦　还原词库原句　✦</div>
          <h2>
            {q.word}
            <span> / </span>
            <em>{q.meaning}</em>
          </h2>
          <div className="nlBroadcast">
            <button data-lab="broadcast">
              <Volume2 size={20} />
              {q.help && !done ? " 听原句 · 已辅助" : " 听原句（计辅助）"}
            </button>
            <button data-lab="half">慢读（计辅助）</button>
          </div>
          <small className="nlAssist">播放后本题不计独立</small>
          <small id="soundStatus" role="status" />
        </div>
        <Sky svg={sky} />
        <div className="nlPlatforms">
          <div className="nlSignal">
            <i />
            <i />
          </div>
          <div className="nlTrain" aria-label="列车编组">
            <Loco engine={engine} smoke={smoke} />
            {q.used.map(car)}
            {!ready && !done && (
              <span className="nlInsert">{m ? "+" : "点击或拖入车厢"}</span>
            )}
          </div>
        </div>
      </div>
      <div className="nlYard">
        {!done ? (
          <>
            <div className="nlTag">
              <strong>
                调车场{" "}
                <b>
                  {pad(m)} / {pad(n)}
                </b>
              </strong>
              {m > 1 && (
                <button
                  data-lab="switchRail"
                  className="switch10"
                  aria-pressed={!!q.switchRail}
                >
                  {q.switchRail ? "退出换轨" : "两车换位"}
                </button>
              )}
              <span>
                {q.switchRail
                  ? q.hold == null
                    ? "选中一节车厢"
                    : "再点另一节交换位置"
                  : ready
                    ? "检查语序，拉下手柄发车"
                    : m
                      ? "拖动调序 · 点已连车厢拆下"
                      : "依次接车 · 拼成一句英文"}
              </span>
            </div>
            <div className="nlStock" aria-label="待编组">
              {q.tiles.map((_, i) => (q.used.includes(i) ? null : car(i)))}
              {ready && (
                <span>
                  <Check /> 全部车厢已连接
                </span>
              )}
            </div>
          </>
        ) : (
          <div className={"nlPass " + (ok ? "right" : "wrong")} role="status">
            <div className="nlSeal">
              <strong>
                {ok ? (q.help ? "辅助完成" : "独立答对") : "暂未发车"}
              </strong>
              <small>{ok ? "DEPARTED" : "WAITING"}</small>
            </div>
            <div>
              <div className="nlRead">
                {q.target.map((x, i) => (
                  <span
                    key={i}
                    className={i === bad ? "nlFix" : ""}
                    style={{ marginRight: ".25em" }}
                  >
                    {x}
                  </span>
                ))}
              </div>
              <span>
                {ok
                  ? stations[index + 1]
                    ? "下一站　" + stations[index + 1]
                    : "抵达终点，收好你的车票。"
                  : tip}
              </span>
            </div>
            <button data-lab="listen" aria-label="听读正确句子">
              <Volume2 />
            </button>
          </div>
        )}
      </div>
      <div className="nlDock">
        <div className="nlMessage">
          <span id="hintText" role="status">
            {q.tip}
          </span>
        </div>
        <div className="nlControls">
          {done ? (
            <>
              {!ok && !q.repaired && (
                <button data-lab="railRepair">重新调车</button>
              )}
              <button data-lab="example">
                {q.aiRetry ? "重试 AI 例句" : "AI 例句"}
              </button>
              <button data-lab="verify">收录例句</button>
              <button className="nlNext" data-lab="next">
                {q.synced
                  ? index + 1 === stations.length
                    ? "查看结算"
                    : "下一题 →"
                  : "保存并继续"}
              </button>
            </>
          ) : (
            <>
              <button data-lab="hint">
                <Lightbulb size={18} /> 提示
              </button>
              <button data-lab="undo" disabled={!m}>
                <Undo size={18} /> 撤回
              </button>
              <button data-lab="skip">记不得了</button>
              <button
                data-lab="check"
                className="nlHandle"
                aria-label="拉动或点按发车"
                data-rail={ready ? "lever" : undefined}
                disabled={!ready}
              >
                <i>
                  <b />
                </i>
                <span>发车</span>
              </button>
            </>
          )}
        </div>
      </div>
      <div id="practiceNote" role="alert" />
    </>
  );
}
export function train(root: HTMLElement, props: Train) {
  paint(root, <View key={props.q.id} {...props} />);
}
