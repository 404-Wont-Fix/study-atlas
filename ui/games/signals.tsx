import { constellation } from "./effects";
import { useState, useRef, useLayoutEffect } from "react";
import { Anchor, Timer, Radio, Volume2 } from "lucide-react";
import { type Props, status } from "./model";
export function Dive({ q, index }: Props) {
  const [scan, set] = useState(0);
  return (
    <div className="dive12">
      <div className="scope12">
        <div style={{ rotate: (scan * 360) / q.tiles.length + "deg" }} />
        <Anchor />
        <small>下潜 {(index + 1) * 50} m</small>
        <h3>{q.cue}</h3>
      </div>
      <div className="buoys12">
        {q.tiles.map((v, i) => (
          <button
            data-lab={"tile:" + i}
            key={i}
            className={status(q, i)}
            disabled={!!q.result}
            onPointerEnter={() => set(i)}
            onFocus={() => set(i)}
          >
            <small>0{i + 1}</small>
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Watch({ q }: Props) {
  return (
    <div className="watch12">
      <div>
        <Timer />
        <strong id="seconds7">{q.result ? "终点" : ""}</strong>
        <h3>{q.cue}</h3>
      </div>
      <section>
        {q.tiles.map((v, i) => (
          <button
            key={i}
            data-lab={"tile:" + i}
            className={status(q, i)}
            disabled={!!q.result}
          >
            <b>0{i + 1}</b>
            {v}
          </button>
        ))}
      </section>
    </div>
  );
}
export function Station({ q }: Props) {
  const [freq, set] = useState(0);
  return (
    <div className="station12">
      <div>
        <Radio />
        <small>拾页广播　/　FM {88 + freq * 5}.0</small>
        <input
          type="range"
          aria-label="预选频道"
          min={0}
          max={q.tiles.length - 1}
          value={freq}
          onChange={(e) => set(+e.target.value)}
        />
        <button data-lab="hear">
          <Volume2 /> 重听
        </button>
        <button data-lab="slow">慢放</button>
        <p id="soundStatus" role="status">
          听清读音后，选择对应频道
        </p>
      </div>
      <section>
        {q.tiles.map((v, i) => (
          <button
            key={i}
            data-lab={"tile:" + i}
            className={status(q, i)}
            disabled={!!q.result}
            onFocus={() => set(i)}
            aria-pressed={freq === i}
          >
            <small>{88 + 5 * i}.0</small> {v}
          </button>
        ))}
      </section>
      <button
        disabled={!!q.result}
        onClick={(e) =>
          e.currentTarget.parentElement
            ?.querySelector<HTMLButtonElement>('[data-lab="tile:' + freq + '"]')
            ?.click()
        }
      >
        接通 {q.tiles[freq]}
      </button>
    </div>
  );
}
export function Stars({ q }: Props) {
  const matched = q.used as unknown as [number, number][];
  const ref = useRef<HTMLDivElement>(null);
  const won = !!q.result?.ok;
  useLayoutEffect(() => {
    const el = ref.current!;
    delete el.dataset.drawn;
    el.querySelectorAll("[aria-pressed]").forEach((b) =>
      b.removeAttribute("aria-pressed"),
    );
    const draw = () => {
      if (el.isConnected) constellation(el, matched, won);
    };
    const watcher = new ResizeObserver(draw);
    watcher.observe(el);
    const first = requestAnimationFrame(draw);
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(first);
    };
  }, [matched.length, won]);
  return (
    <>
      <h3>{q.result?.ok ? "星图已点亮" : q.cue}</h3>
      <div className="tiles" ref={ref}>
        {[q.left || [], q.tiles].map((list, s) => (
          <div key={s}>
            {list.map((t, i) => {
              const on = matched.some((x) => x[s] === i);
              return (
                <button
                  key={i}
                  className={on ? "match" : ""}
                  data-drag={s ? undefined : "1"}
                  disabled={on || !!q.result}
                  data-lab={(s ? "tile:" : "left:") + i}
                >
                  <span>{t}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </>
  );
}
