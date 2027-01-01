import { useEffect, useRef, useState } from "react";
import {
  Check,
  Pencil,
  RefreshCw,
  Save,
  Search,
  Undo2,
  Volume2,
} from "lucide-react";
import { Button } from "../kit/button";
import {
  AUDIO_ASSETS,
  PLAY_LABEL,
  assetByFile,
  playState,
  reasonText,
  type PlayState,
  type ProbeResult,
} from "../lesson/phonemes";
import { failureText, playAudioFile, probeAudio } from "../lesson/audio";

declare function api<T>(path: string, body?: unknown): Promise<T>;

type Issue = {
  code: string;
  label: string;
  field: string;
  message: string;
  at: number | null;
};
type Segment = {
  start: number;
  end: number;
  letters: string;
  phoneme: string;
  phonemes?: string[];
  position: number;
  audio: string;
  accent: string;
  silent?: boolean;
  status: string;
  source: string;
  note?: string;
  audioReady?: boolean;
  origin?: string;
};
type Pattern = {
  phoneme: string;
  label: string;
  examples: string[];
  mouth: string;
  audio: string;
};
type Row = {
  word: string;
  origin: string;
  status: string;
  verified: boolean;
  mapped?: boolean;
  segments: Segment[];
  issues: Issue[];
  audioMissing: string[];
  sourceMissing: string[];
  pattern?: Pattern;
};
type Reply = {
  migrated: boolean;
  dictionary: { name: string; type: string; required: boolean; note: string }[];
  rows: Row[];
  missing: { word: string; code: string; detail: string }[];
  counts: Record<string, number>;
};
type Field = "start" | "end" | "letters" | "phoneme" | "audio" | "accent" | "source";
type Draft = {
  word: string;
  segments: Record<Field, string>[];
};
const label: Record<string, string> = {
  guided: "待审",
  verified: "已通过",
  retired: "停用",
  missing: "未映射",
};
const countLabel: Record<string, string> = {
  NO_AUDIO: "无录音",
  NO_SOURCE: "缺来源",
  NOT_MAPPED: "未映射",
  LEGACY_ONLY: "仅旧数据",
  GAP: "缺段",
  SILENT: "静音",
  ONE_TO_MANY: "一对多",
  OUT_OF_RANGE: "越界",
  OVERLAP: "重叠",
  MISMATCH: "错拼",
};
const message = (e: unknown) =>
  e instanceof Error ? e.message : "请检查网络或权限后重试";

function draftOf(row: Row): Draft {
  return {
    word: row.word,
    segments: row.segments.map((x) => ({
      start: String(x.start),
      end: String(x.end),
      letters: x.letters,
      phoneme: x.phoneme,
      audio: x.audio,
      accent: x.accent,
      source: x.source,
    })),
  };
}
function payload(draft: Draft, verify: boolean) {
  return {
    word: draft.word,
    verify,
    segments: draft.segments.map((x) => ({
      start: Number(x.start),
      end: Number(x.end),
      letters: x.letters.trim().toLowerCase(),
      phoneme: x.phoneme.trim(),
      audio: x.audio.trim().toLowerCase(),
      accent: x.accent.trim(),
      source: x.source.trim(),
      status: verify ? "verified" : "guided",
    })),
  };
}

function AudioList({
  probes,
  filter,
  query,
  scanning,
}: {
  probes: Record<string, ProbeResult | "loading">;
  filter: "all" | PlayState;
  query: string;
  scanning: boolean;
}) {
  const stateOf = (file: string, index: number): PlayState | "loading" => {
    const asset = AUDIO_ASSETS[index];
    const probe = probes[file];
    if (!probe || probe === "loading") return "loading";
    return playState(asset, probe);
  };
  const counts: Record<string, number> = { playable: 0, pending: 0, none: 0 };
  AUDIO_ASSETS.forEach((asset, i) => {
    const state = stateOf(asset.file, i);
    if (state !== "loading") counts[state] += 1;
  });
  const text = query.trim().toLowerCase();
  const rows = AUDIO_ASSETS.map((asset, i) => ({
    asset,
    state: stateOf(asset.file, i),
    probe: probes[asset.file],
  })).filter(({ asset, state }) => {
    if (filter !== "all" && state !== filter) return false;
    if (!text) return true;
    return (
      asset.symbol + " " + asset.example + " " + asset.file + " " + asset.group
    )
      .toLowerCase()
      .includes(text);
  });
  const kindLabel: Record<string, string> = {
    phoneme: "音素",
    letter: "字母名",
    example: "真人例词",
    legacy: "旧版",
  };
  return (
    <div className="paAudio">
      <p className="paAudioNote">
        只在本页检测文件可否播放，不保存结论；字母名录音不能当音素使用。
        {scanning ? " 正在检测…" : ""}
      </p>
      <div className="paCounts">
        <span className="paChip">可播 {counts.playable}</span>
        <span className="paChip">待核验 {counts.pending}</span>
        <span className="paChip">暂无录音 {counts.none}</span>
      </div>
      <div className="paRows">
        {rows.map(({ asset, state, probe }) => {
          const detail =
            probe && probe !== "loading" ? probe : undefined;
          return (
            <article
              className="paRow paAudioRow"
              key={asset.file}
              data-state={state}
            >
              <div className="paRowHead">
                <div className="paWord">
                  <b>{asset.symbol}</b>
                  <span
                    className={
                      "paState " +
                      (state === "none"
                        ? "pa-missing"
                        : state === "pending"
                          ? "pa-guided"
                          : "pa-verified")
                    }
                  >
                    {state === "loading" ? "检测中" : PLAY_LABEL[state]}
                  </span>
                  <small>
                    {kindLabel[asset.kind] || asset.kind} · {asset.file}.mp3
                  </small>
                </div>
                {state !== "loading" && (
                  <div className="paActions">
                    <Button
                      size="sm"
                      variant="outline"
                      data-pa="play"
                      data-audio={asset.file}
                    >
                      <Volume2 size={14} />
                      试听
                    </Button>
                  </div>
                )}
              </div>
              <div className="paSummary">
                <span className="paSeg">{asset.example}</span>
                <span>{asset.accent}</span>
                <span>{asset.credit}</span>
                {detail?.durationMs ? (
                  <span>
                    {Math.round((detail.durationMs / 1000) * 10) / 10} 秒
                  </span>
                ) : null}
              </div>
              <small>{asset.tip}</small>
              {asset.note && <small className="paWarn">{asset.note}</small>}
              {state === "none" && detail && (
                <small className="paWarn">{reasonText(detail.state)}</small>
              )}
            </article>
          );
        })}
        {!rows.length && <p>当前筛选没有条目。</p>}
      </div>
    </div>
  );
}

export function PhonicsAudit() {
  const [reply, setReply] = useState<Reply>();
  const [type, setType] = useState("word");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [draft, setDraft] = useState<Draft>();
  const [audioProbes, setAudioProbes] = useState<
    Record<string, ProbeResult | "loading">
  >({});
  const [audioFilter, setAudioFilter] = useState<"all" | PlayState>("all");
  const [audioQuery, setAudioQuery] = useState("");
  const [scanning, setScanning] = useState(false);
  const scanStarted = useRef(false);
  const scanningRef = useRef(false);
  const box = useRef<HTMLElement>(null);

  async function scanAll() {
    if (scanningRef.current) return;
    scanningRef.current = true;
    setScanning(true);
    setNote("");
    let index = 0;
    const worker = async () => {
      while (index < AUDIO_ASSETS.length) {
        const asset = AUDIO_ASSETS[index++];
        setAudioProbes((old) => ({ ...old, [asset.file]: "loading" }));
        const result = await probeAudio(asset.file, true);
        setAudioProbes((old) => ({ ...old, [asset.file]: result }));
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    scanningRef.current = false;
    setScanning(false);
  }

  async function load(next?: { type?: string; status?: string; q?: string }) {
    const nextType = next?.type ?? type;
    if (nextType === "audio") return;
    const nextStatus = next?.status ?? status;
    const nextQuery = next?.q ?? q;
    setBusy(true);
    setNote("");
    try {
      const query = new URLSearchParams({ type: nextType });
      if (nextStatus) query.set("status", nextStatus);
      if (nextQuery.trim()) query.set("q", nextQuery.trim().toLowerCase());
      setReply(await api<Reply>("lesson/phonics/audit?" + query.toString()));
    } catch (e) {
      setNote(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function save(verify: boolean, row: Row, source?: Draft) {
    const current = source ?? draftOf(row);
    setBusy(true);
    setNote("");
    try {
      const res = await api<{ rows: Segment[] }>(
        "lesson/phonics/audit",
        payload(current, verify),
      );
      setDraft(undefined);
      await load();
      setNote(
        verify
          ? "已通过审核，学习端读回 " + res.rows.length + " 个片段"
          : "已退回待审，学习端不会再出这道题",
      );
    } catch (e) {
      setNote(message(e));
    } finally {
      setBusy(false);
    }
  }
  function startEdit(row: Row) {
    setDraft(draftOf(row));
    setNote("");
  }
  function updateField(index: number, name: Field, value: string) {
    setDraft((current) =>
      current
        ? {
            ...current,
            segments: current.segments.map((segment, i) =>
              i === index ? { ...segment, [name]: value } : segment,
            ),
          }
        : current,
    );
  }
  const issueFor = (row: Row, segmentIndex: number) =>
    row.issues.find(
      (x) => x.at !== null && x.at === row.segments[segmentIndex]?.start,
    );

  // 宿主会对 select 做原生控件替换（inkSelect），设置页的部分点击也不再走合成事件；
  // 面板交互统一用原生委托（指针 / 键盘 / 输入 / 变更），保证按钮与替换控件都可用。
  const live = useRef({
    rows: [] as Row[],
    draft: undefined as Draft | undefined,
    type,
    status,
    q,
    load,
    save,
    startEdit,
    updateField,
  });
  live.current = {
    rows: reply?.rows ?? [],
    draft,
    type,
    status,
    q,
    load,
    save,
    startEdit,
    updateField,
  };
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const act = (target: HTMLElement) => {
      const typeButton = target.closest<HTMLElement>("[data-pa-type]");
      if (typeButton && el.contains(typeButton)) {
        const value = typeButton.dataset.paType || "word";
        setType(value);
        setNote("");
        if (value === "audio") {
          if (!scanStarted.current) {
            scanStarted.current = true;
            void scanAll();
          }
        } else {
          void live.current.load({ type: value });
        }
        return true;
      }
      const audioFilterButton = target.closest<HTMLElement>(
        "[data-pa-audio-filter]",
      );
      if (audioFilterButton && el.contains(audioFilterButton)) {
        setAudioFilter(
          (audioFilterButton.dataset.paAudioFilter || "all") as
            | "all"
            | PlayState,
        );
        return true;
      }
      const statusButton = target.closest<HTMLElement>("[data-pa-status]");
      if (statusButton && el.contains(statusButton)) {
        const value = statusButton.dataset.paStatus || "";
        setStatus(value);
        void live.current.load({ status: value });
        return true;
      }
      const button = target.closest<HTMLElement>("[data-pa]");
      if (!button || !el.contains(button)) return false;
      const state = live.current;
      const holder = button.closest<HTMLElement>("[data-word]");
      const word = button.dataset.word || holder?.dataset.word || "";
      const row = state.rows.find((x) => x.word === word);
      switch (button.dataset.pa) {
        case "refresh":
        case "filter":
          void state.load();
          return true;
        case "edit":
          if (row) state.startEdit(row);
          return true;
        case "verify":
          if (row) void state.save(true, row, state.draft?.word === row.word ? state.draft : undefined);
          return true;
        case "unverify":
          if (row) void state.save(false, row, state.draft?.word === row.word ? state.draft : undefined);
          return true;
        case "save":
          if (row) void state.save(false, row, state.draft);
          return true;
        case "cancel":
          setDraft(undefined);
          return true;
        case "play": {
          const id = button.dataset.audio || "";
          if (id) {
            setNote("");
            playAudioFile(
              id,
              () => undefined,
              (reason) => setNote(failureText(reason)),
            );
          }
          return true;
        }
        case "audio-scan":
          void scanAll();
          return true;
        default:
          return false;
      }
    };
    const pointer = (e: Event) => {
      const target = e.target;
      if (target instanceof HTMLElement) act(target);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.tagName === "INPUT" || target.tagName === "SELECT") return;
      if (act(target)) e.preventDefault();
    };
    const input = (e: Event) => {
      const target = e.target;
      if (!(target instanceof HTMLInputElement)) return;
      if (target.dataset.paSearch !== undefined) {
        setQ(target.value);
        return;
      }
      if (target.dataset.paAudioSearch !== undefined) {
        setAudioQuery(target.value);
        return;
      }
      if (target.dataset.paField) {
        const index = Number(target.dataset.paIndex);
        live.current.updateField(index, target.dataset.paField as Field, target.value);
      }
    };
    el.addEventListener("pointerup", pointer);
    el.addEventListener("keydown", key);
    el.addEventListener("input", input);
    return () => {
      el.removeEventListener("pointerup", pointer);
      el.removeEventListener("keydown", key);
      el.removeEventListener("input", input);
    };
  }, []);
  useEffect(() => {
    void load();
  }, []);

  return (
    <section className="p-panel phonicsAudit" data-lab="phonicsAudit" ref={box}>
      <div className="p-title paHead">
        <div>
          <h2>知识与拼读审核</h2>
          <small>对照片段与目标音再听录音；修改回到待审，未通过前学习端不计分</small>
        </div>
        <Button variant="outline" data-pa="refresh" disabled={busy}>
          <RefreshCw />
          刷新
        </Button>
      </div>
      <div className="paToolbar">
        <div className="paTypes" role="group" aria-label="审核类型">
          {(
            [
              ["word", "单词片段"],
              ["pattern", "拼读规律"],
              ["audio", "音素录音"],
            ] as [string, string][]
          ).map(([value, text]) => (
            <button
              key={value}
              type="button"
              data-pa-type={value}
              aria-pressed={type === value}
            >
              {text}
            </button>
          ))}
        </div>
        <label className="paSearch">
          <Search size={15} aria-hidden="true" />
          <input
            aria-label={type === "audio" ? "查音标、例词或文件" : "查找词或规律"}
            placeholder={
              type === "audio" ? "查音标 / 例词 / 文件" : "查找词或规律"
            }
            data-pa-search={type === "audio" ? undefined : ""}
            data-pa-audio-search={type === "audio" ? "" : undefined}
            defaultValue={type === "audio" ? audioQuery : q}
          />
        </label>
        {type === "audio" ? (
          <Button
            variant="outline"
            data-pa="audio-scan"
            disabled={scanning}
          >
            <RefreshCw />
            {scanning ? "检测中…" : "检测全部"}
          </Button>
        ) : (
          <Button variant="outline" data-pa="filter" disabled={busy}>
            查询
          </Button>
        )}
      </div>
      {type === "audio" ? (
        <div className="paStatus" role="group" aria-label="录音状态">
          {(
            [
              ["all", "全部"],
              ["playable", "可播"],
              ["pending", "待核验"],
              ["none", "暂无录音"],
            ] as ["all" | PlayState, string][]
          ).map(([value, text]) => (
            <button
              key={value}
              type="button"
              data-pa-audio-filter={value}
              aria-pressed={audioFilter === value}
            >
              {text}
            </button>
          ))}
        </div>
      ) : (
        <div className="paStatus" role="group" aria-label="审核状态">
          {(
            [
              ["", "全部"],
              ["guided", "待审"],
              ["verified", "已通过"],
              ["retired", "停用"],
            ] as [string, string][]
          ).map(([value, text]) => (
            <button
              key={value || "all"}
              type="button"
              data-pa-status={value}
              aria-pressed={status === value}
            >
              {text}
            </button>
          ))}
        </div>
      )}
      {note && <p role="status">{note}</p>}
      {type === "audio" ? (
        <AudioList
          probes={audioProbes}
          filter={audioFilter}
          query={audioQuery}
          scanning={scanning}
        />
      ) : !reply ? (
        <p>正在读取审核清单…</p>
      ) : !reply.migrated ? (
        <p>
          尚未建立拼读映射表。请先执行 database/upgrade-11.2-phonics.sql，再回来审核。
        </p>
      ) : (
        <>
          <div className="paCounts">
            {Object.entries(reply.counts).map(([code, n]) => (
              <span key={code} className="paChip">
                {countLabel[code] || code} · {n}
              </span>
            ))}
            {!Object.keys(reply.counts).length && <span>没有发现缺失项</span>}
          </div>
          <div className="paRows">
            {reply.rows.map((row) => (
              <article className="paRow" key={row.word + row.origin} data-word={row.word}>
                <div className="paRowHead">
                  <div className="paWord">
                    <b>{row.word}</b>
                    <span className={"paState pa-" + row.status}>
                      {label[row.status] || row.status}
                    </span>
                    <small>
                      {row.origin === "legacy"
                        ? "旧 info.parts（只读）"
                        : row.origin === "pattern"
                          ? "拼读规律"
                          : "词级映射"}
                    </small>
                  </div>
                  {row.origin !== "pattern" && (
                    <div className="paActions">
                      <Button
                        variant="outline"
                        size="sm"
                        data-pa="edit"
                        disabled={busy}
                      >
                        <Pencil size={14} />
                        编辑
                      </Button>
                      <Button
                        variant="default"
                        size="sm"
                        data-pa="verify"
                        disabled={busy || !row.segments.length}
                      >
                        <Check size={14} />
                        通过
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        data-pa="unverify"
                        disabled={busy || row.status === "guided"}
                      >
                        <Undo2 size={14} />
                        退回待审
                      </Button>
                    </div>
                  )}
                </div>
                {row.pattern ? (
                  <div className="paSummary">
                    {row.pattern.label} · /{row.pattern.phoneme}/
                    {row.pattern.audio ? (
                      <button
                        type="button"
                        className="paPlay"
                        data-pa="play"
                        data-audio={row.pattern.audio}
                      >
                        <Volume2 size={14} /> 听录音
                      </button>
                    ) : (
                      <span className="paWarn">暂无录音</span>
                    )}
                  </div>
                ) : (
                  <div className="paSummary">
                    {row.segments.length
                      ? row.segments.map((segment) => (
                          <span key={segment.start} className="paSeg">
                            {segment.letters}
                            <i>
                              [{segment.start},{segment.end}) /{segment.phoneme}/
                            </i>
                            {segment.audio ? (
                              <>
                                <button
                                  type="button"
                                  className="paPlay"
                                  data-pa="play"
                                  data-audio={segment.audio}
                                  aria-label={"听 " + segment.letters}
                                >
                                  <Volume2 size={13} />
                                </button>
                                <small className="paAudioTag">
                                  {assetByFile(segment.audio)?.review ===
                                  "pending"
                                    ? PLAY_LABEL.pending
                                    : PLAY_LABEL.playable}
                                </small>
                              </>
                            ) : (
                              <em className="paWarn">无录音</em>
                            )}
                          </span>
                        ))
                      : "还没有字母片段映射"}
                  </div>
                )}
                {!!row.issues.length && (
                  <ul className="paIssues">
                    {row.issues.map((x, i) => (
                      <li key={x.code + i}>
                        <b>{x.label}</b> {x.message}
                        {x.field && <em>{x.field}</em>}
                      </li>
                    ))}
                  </ul>
                )}
                {draft?.word === row.word && (
                  <div className="paEditor">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void save(false, row, draft);
                      }}
                    >
                      {draft.segments.map((segment, index) => (
                        <div className="paEditRow" key={index}>
                          {(
                            [
                              ["letters", "字母"],
                              ["start", "起"],
                              ["end", "止"],
                              ["phoneme", "音素"],
                              ["audio", "录音 id"],
                              ["accent", "口音"],
                              ["source", "来源"],
                            ] as [Field, string][]
                          ).map(([name, text]) => {
                            const issue = issueFor(row, index);
                            return (
                              <label
                                key={name}
                                className={
                                  issue && issue.field === name ? "paBad" : ""
                                }
                              >
                                <span>{text}</span>
                                <input
                                  value={segment[name]}
                                  data-pa-field={name}
                                  data-pa-index={index}
                                  onChange={() => undefined}
                                />
                              </label>
                            );
                          })}
                          <Button
                            type="button"
                            variant="ghost"
                            data-pa="play"
                            data-audio={segment.audio}
                            disabled={!segment.audio.trim()}
                          >
                            <Volume2 size={16} />
                          </Button>
                        </div>
                      ))}
                      <div className="paActions">
                        <Button
                          type="button"
                          variant="outline"
                          data-pa="save"
                          disabled={busy}
                        >
                          <Save size={16} />
                          保存为待审
                        </Button>
                        <Button type="button" variant="ghost" data-pa="cancel">
                          取消
                        </Button>
                      </div>
                    </form>
                  </div>
                )}
              </article>
            ))}
            {!reply.rows.length && <p>当前筛选没有条目。</p>}
          </div>
          <details className="paAppendix">
            <summary>缺失清单（{reply.missing.length}）与字段字典</summary>
            <ul>
              {reply.missing.map((x, i) => (
                <li key={x.word + x.code + i}>
                  <b>{x.word}</b> · {x.code} · {x.detail}
                </li>
              ))}
            </ul>
            <dl>
              {reply.dictionary.map((f) => (
                <div key={f.name}>
                  <dt>
                    {f.name}
                    {f.required ? " *" : ""}
                  </dt>
                  <dd>
                    {f.type} · {f.note}
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        </>
      )}
    </section>
  );
}

