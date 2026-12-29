import { Coach } from "../coach/coach";
import { Volume2 } from "lucide-react";
type Word = { id: string; word: string; meaning: string };
export type LedgerPage = {
  kind: "ledger";
  total: number;
  page: number;
  next: boolean;
  term: string;
  filter: string;
  sort: string;
  selected: number;
  picking: boolean;
  last: number;
  paused: boolean;
  rows: (Word & {
    example: string;
    pron: string;
    pos: string;
    rank: string;
    dates: string;
    skills: string[];
    star: boolean;
    pick: boolean;
  })[];
};
export function Ledger(m: LedgerPage) {
  return (
    <div className="shelf4">
      <div className="split">
        <button data-a="fxHome">← 学习空间</button>
        <div className="row">
          <button className="inkLaunch" data-lab="menu">
            ✦ 趣味练习
          </button>
          <button data-a="wcAdd">手动加词</button>
          <button data-a="wcPrompt">复制加词指令</button>
          <button data-a="nxSelect">{m.picking ? "退出多选" : "多选"}</button>
          {m.picking ? (
            <button className="primary" data-a="nxPicked" disabled={m.paused}>
              练习所选 · {m.selected}
            </button>
          ) : (
            m.last > 0 && (
              <button data-a="nxPickLast" disabled={m.paused}>
                练习上次所选 · {m.last}
              </button>
            )
          )}
        </div>
      </div>
      <div className="wordLedger">
        <div className="split">
          <h3>词条索引 · {m.total}</h3>
          <div className="row">
            <button
              aria-label="上一页"
              data-a={"wcPage:" + (m.page - 1)}
              disabled={!m.page}
            >
              ‹
            </button>
            <small>
              {m.page + 1}
              {!m.term &&
                m.filter === "all" &&
                " / " + Math.max(1, Math.ceil(m.total / 20))}
            </small>
            <button
              aria-label="下一页"
              data-a={"wcPage:" + (m.page + 1)}
              disabled={!m.next}
            >
              ›
            </button>
          </div>
        </div>
        <div className="wordControls">
          <select id="wordRange" aria-label="词汇状态" defaultValue={m.filter}>
            {Object.entries({
              all: "全部状态",
              new: "未学",
              due: "待复习",
              weak: "曾出错",
              studied: "已学过",
              mastered: "已过关",
            }).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
          <select id="wordOrder" aria-label="词汇排序" defaultValue={m.sort}>
            {Object.entries({
              added: "录入顺序",
              az: "按字母",
              errors: "错得多优先",
              due: "到期时间",
            }).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <button data-a="libPhrases" className="link">
            短语
          </button>
          <button data-a="libBatch" className="link">
            批量管理
          </button>
        </div>
        <div className="row">
          <input
            type="search"
            id="wordSearch"
            placeholder="搜单词或中文"
            defaultValue={m.term}
          />
          <button data-a="wcFind">查找</button>
          {m.term && <button data-a="wcClear">清除</button>}
        </div>
        <section className="lex5">
          {!m.rows.length && <p>暂时没有匹配的词条。</p>}
          {m.rows.map((w, i) => (
            <div key={w.id} className="entry5">
              {m.picking && (
                <input
                  type="checkbox"
                  aria-label={"选择 " + w.word}
                  data-pick={i}
                  defaultChecked={w.pick}
                />
              )}
              <button
                data-a={"wcRead:" + i}
                className="play5"
                aria-label={"朗读 " + w.word}
              >
                <Volume2 size={18} />
              </button>
              <details>
                <summary>
                  <span>
                    <b>{w.word}</b> <small>{w.pron}</small>
                  </span>
                  <span>{[w.pos, w.meaning].filter(Boolean).join(" · ")}</span>
                  <span className="tag">{w.rank}</span>
                </summary>
                <p>{w.example}</p>
                {w.skills.map((k) => (
                  <small key={k}>{k}　</small>
                ))}
                {w.meaning && /^[a-z][a-z' -]{0,47}$/i.test(w.word) && (
                  <>
                    <Coach
                      label="AI 记忆提示"
                      request={{
                        task: "hint",
                        input: {
                          word: w.word,
                          meaning: w.meaning.slice(0, 160),
                        },
                      }}
                    />
                    <Coach
                      label="AI 情境例句"
                      request={{
                        task: "context",
                        input: {
                          word: w.word,
                          meaning: w.meaning.slice(0, 160),
                        },
                      }}
                    />
                  </>
                )}
                {w.example && w.example.length <= 700 && (
                  <Coach
                    label="AI 翻译原句"
                    request={{
                      task: "translation",
                      input: { text: w.example },
                    }}
                  />
                )}
                <p>{w.dates}</p>
                <div className="row">
                  {Object.entries({
                    libSound: "拼读",
                    libTeach: "资料",
                    libResults: "进度",
                    wcEdit: "编辑",
                    wcRemove: "删除",
                  }).map(([k, v]) => (
                    <button
                      key={k}
                      className={k === "wcRemove" ? "danger" : ""}
                      data-a={k + ":" + i}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </details>
              <button className="link" data-a={"nxStar:" + i}>
                {w.star ? "★ 已收藏" : "☆ 收藏"}
              </button>
              <button
                data-a={"nxSingle:" + i}
                className="link"
                disabled={m.paused}
              >
                练习
              </button>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
export type ReceiptPage = {
  kind: "receipt";
  title: string;
  date: string;
  words: Word[];
  fresh: number;
  duration: string;
  count: number;
  left: number;
  unseen: number;
  stats: { label: string; n: number; good: number; solo: number }[];
  notes: string;
  weak: string[];
  passed: string[];
  pending: string[];
  due: string;
  sync: number;
};
export function Receipt(m: ReceiptPage) {
  return (
    <div className="work4 finale5">
      <div className="album5">
        <article>
          <small>拾页　/　{m.date}</small>
          <h2>{m.title}</h2>
          <div className="seal5">
            ✦<b>{m.words.length}</b>词
          </div>
          <p>
            新词 {m.fresh}　·　复习 {m.words.length - m.fresh}　·　{m.duration}
          </p>
          <div className="names5">
            {m.words.map((w) => (
              <span key={w.id}>{w.word}</span>
            ))}
          </div>
        </article>
        <article>
          <small>学习手记　/　07</small>
          <h3>{m.stats.length ? "练习记录" : "翻过的词卡"}</h3>
          <p>
            完成 {m.count} 项 · 剩余 {m.left} 项 · 未接触 {m.unseen} 词
          </p>
          {m.stats.length
            ? m.stats.map((x) => (
                <div key={x.label} className="tally5">
                  <b>{x.label}</b>
                  <progress
                    style={{ width: "100%", accentColor: "#627442" }}
                    value={x.good}
                    max={x.n}
                  />
                  <span>
                    {x.good}/{x.n}　独立 {x.solo}
                  </span>
                </div>
              ))
            : m.words.map((w) => (
                <div className="split" key={w.id}>
                  <b>{w.word}</b>
                  <span>{w.meaning}</span>
                </div>
              ))}
          <hr />
          <p>{m.notes}</p>
          {!!m.stats.length && (
            <>
              <p>待强化　{m.weak.join("，") || "本轮无薄弱项"}</p>
              <p>新增达标　{m.passed.join("、") || "暂无"}</p>
            </>
          )}
          {!!m.pending.length && <p>尚未全部达标　{m.pending.join("、")}</p>}
          <strong>下次复习　{m.due}</strong>
          <p>
            初识与同轮练习不计独立。同日满足独立条件可到 L2，跨日稳定验证才到
            L3。
          </p>
          <p role="status">
            {m.sync
              ? "同步未完成 · 已保留本机记录"
              : m.count
                ? "✓ 已同步"
                : "没有产生记录"}
          </p>
        </article>
      </div>
      {m.sync ? (
        <div className="syncConflict">
          <b>{m.sync} 条作答尚未同步</b>
          <p>重新加载词库重试，或保留到稍后继续。</p>
          <div className="row">
            <button data-a="fxEnd" className="primary">
              重试同步
            </button>
            <button data-a="fxRebase">重新加载词库并重试</button>
          </div>
          <div className="row">
            <button data-a="fxLeave">返回学习桌（保留本机记录）</button>
            <button data-a="fxConflict" className="danger">
              放弃本机记录
            </button>
          </div>
        </div>
      ) : (
        <div className="row">
          {!!m.words.length && (
            <>
              <button data-a="fxPass">新一轮复测 →</button>
              <button data-a="nxAgain">继续强化本轮词</button>
              <button
                data-lab="recent"
                data-words={JSON.stringify(m.words.map((w) => w.id))}
              >
                用本轮词去闯关 ↗
              </button>
              <button data-a="nxHistory">结合历史词复习</button>
            </>
          )}
          <button data-a="fxDone" className="primary">
            结束本次学习
          </button>
          {!!m.weak.length && <button data-a="fxWeak">只练薄弱项</button>}
          <button data-a="fxBook">个人词库</button>
        </div>
      )}
    </div>
  );
}
