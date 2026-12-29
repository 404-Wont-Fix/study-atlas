import parse from "html-react-parser";
import { useState } from "react";
import { Gavel, Scale, Volume2, ShoppingBasket, Feather } from "lucide-react";
import { status, type Props } from "./model";
export function Town({ q, art, scene }: Props) {
  const [held, set] = useState<number>();
  return (
    <div className="market12">
      <div className="street12">
        {parse(scene)}
        <button data-lab="request">
          <Volume2 />
          <h3>{q.cue}</h3>
        </button>
      </div>
      <div className="counter12">
        {q.tiles.map((v, i) => (
          <button
            aria-label={"货架 " + (i + 1)}
            key={i}
            className={status(q, i)}
            data-drag="1"
            disabled={!!q.result}
            data-lab={"tile:" + i}
            onPointerDown={() => set(i)}
            onFocus={() => set(i)}
          >
            {parse(art(v))}
            {q.result && v}
          </button>
        ))}
      </div>
      <div className="parcel8 delivery12">
        <ShoppingBasket />
        {q.result?.ok
          ? "已送达"
          : q.result
            ? "请核对绿色标记"
            : held != null
              ? "放进购物篮"
              : "拖到篮子里交付 · 也可直接点选"}
      </div>
    </div>
  );
}
export function Story({ q, art, scene, index }: Props) {
  const [line, set] = useState(-1);
  const sentences = q.passage?.match(/[^.!?]+[.!?]?/g) || [];
  return (
    <div className="folio12">
      <article>
        <small>拾页短篇　·　第 {index + 1} 页</small>
        <h3>{q.location}</h3>
        {sentences.map((s, i) => (
          <button
            key={i}
            data-lab={"narrate:" + i}
            aria-pressed={i === line}
            onClick={() => set(i)}
          >
            {s.trim()}
          </button>
        ))}
        <p>
          <Feather size={16} /> 轻点句子听读 · 找到答案的依据
        </p>
      </article>
      <article>
        <div className="plate12">{parse(scene)}</div>
        <h3>{q.cue}</h3>
        {q.tiles.map((t, i) => (
          <button
            className={status(q, i)}
            disabled={!!q.result}
            key={i}
            data-lab={"tile:" + i}
          >
            {parse(art(t))}
            {t}
          </button>
        ))}
      </article>
    </div>
  );
}
export function Court({ q, index }: Props) {
  const right = q.correct?.split(" ") || [];
  return (
    <div className="court12">
      <Scale size={56} />
      <article>
        <small>拾页巡回法庭　/　案卷 {index + 1}</small>
        <h3>
          {q.cue.split(" ").map((v, i) => (
            <button
              key={i}
              data-lab={"mark:" + i}
              disabled={!!q.result}
              aria-pressed={q.mark === i}
            >
              {q.result && v !== right[i] ? (
                <>
                  <del>{v}</del> <ins>{right[i]}</ins>
                </>
              ) : (
                v
              )}
            </button>
          ))}
        </h3>
        <p>
          {q.result
            ? q.explain
            : q.mark != null
              ? "已圈出疑点，选择判决"
              : "点按证词圈出疑点，再敲槌裁决"}
        </p>
      </article>
      {q.tiles.map((v, i) => (
        <button
          key={i}
          disabled={!!q.result}
          className={status(q, i)}
          data-lab={"tile:" + i}
        >
          <Gavel />
          {v}
        </button>
      ))}
    </div>
  );
}
