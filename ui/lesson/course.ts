export type PhonicSegment = {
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
  audioReady?: boolean;
};
export type Word = {
  id: string;
  word: string;
  meaning: string;
  rev: number;
  tries: number;
  seen?: number;
  example?: string;
  verifiedContext?: {
    id: string;
    sentence: string;
    kind?: string;
    translation?: string;
    options?: string;
    answer_key?: string;
  };
  info?: { parts?: string[][] };
  phonics?: { segments: PhonicSegment[]; status: string };
};

export function optionPool(
  word: Word,
  words: Word[],
  kind: "zh" | "en",
  limit = 3,
): string[] {
  const zh = kind === "zh";
  const answer = zh ? word.meaning : word.word;
  return words
    .filter(
      (x) =>
        x.id !== word.id &&
        (zh
          ? x.meaning !== answer &&
            !x.meaning.includes(answer) &&
            !answer.includes(x.meaning)
          : x.word.toLowerCase() !== answer.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Math.abs(a.word.length - word.word.length) -
        Math.abs(b.word.length - word.word.length),
    )
    .map((x) => (zh ? x.meaning : x.word))
    .filter((text, i, arr) => arr.indexOf(text) === i)
    .slice(0, limit);
}
export type Plan = {
  guided?: string[];
  history?: Pick<Word, "word" | "id" | "meaning">[];
  evidence?: {
    id: string;
    ability: string;
    errors: number;
    assisted: number;
    first: number;
  }[];

  date: string;
  settings: { dailyNew: number };
  items: { id: string; bucket: string; ability: string; row: Word | null }[];
};
export type Line = {
  who: string;
  say: string;
  zh: string;
  mode: "read" | "tiles";
  prop: string;
};
export type Story = {
  fork?: {
    optionId: string;
    label: string;
    say: string;
    zh: string;
    next: "resume";
  }[];
  evidence?: number;

  title: string;
  intro: string;
  lines: Line[];
  gloss: Record<string, string>;
  ask: string;
  options: string[];
  why: string;
};
export type Mode =
  | "learn"
  | "image"
  | "picture"
  | "meaning"
  | "reverse"
  | "listen"
  | "audioMeaning"
  | "rebuild"
  | "gap"
  | "recall"
  | "dictation"
  | "context"
  | "sound"
  | "phoneme"
  | "match"
  | "story";
export type Draft = {
  revealed?: boolean;
  selected?: string;
  input?: string;
  order?: string[];
  help?: boolean;
  textOnly?: boolean;
  completed?: string[];
  evidence?: MatchEvidence[];
  chosen?: number[];
  hint?: string;
};
export type Step = {
  uid?: string;
  reason?: string;
  test?: boolean;
  fork?: boolean;
  draft?: Draft;
  mode: Mode;
  id: string;
  retry?: boolean;
  part?: number;
  story?: Story;
  line?: number;
  group?: string[];
};
export type MatchEvidence = {
  textOnly?: boolean;
  assisted?: boolean;
  id: string;
  input: string;
  ok: boolean;
  retry?: boolean;
};
export type Scene = {
  nodes: { template: string; plugins: string[]; data: { word?: string } }[];
};
export const kinds = {
  learn: "初识",
  image: "英选中",
  picture: "中选英",
  meaning: "英选中",
  reverse: "中选英",
  listen: "听音选词",
  audioMeaning: "听音选义",
  rebuild: "拼写",
  gap: "拼写",
  recall: "独立回忆",
  dictation: "听写",
  context: "句中词义",
  sound: "自然拼读",
  phoneme: "自然拼读",
  match: "听音选词",
  story: "互动故事",
};
export const labels: Record<Mode, string> = {
  rebuild: "字母重组",
  learn: "初识",
  image: "图词辨认",
  picture: "看图选词",
  meaning: "英选中",
  reverse: "中选英",
  listen: "听音选词",
  audioMeaning: "听音选义",
  gap: "拼写",
  recall: "独立回忆",
  dictation: "听写",
  context: "句中词义",
  sound: "自然拼读",
  phoneme: "音素找字母",
  match: "听音配对",
  story: "互动故事",
};
export const titles: Record<Mode, string> = {
  learn: "认识这个词",
  image: "选择对应的图片",
  picture: "看图片，选单词",
  meaning: "选一个意思",
  reverse: "选出对应的英文",
  listen: "你听到了哪个单词？",
  audioMeaning: "你听到了哪个意思？",
  rebuild: "把字母拼成单词",
  gap: "补上缺少的字母",
  recall: "回想这个词",
  dictation: "写出听到的单词",
  context: "理解句中的词",
  sound: "这个字母发什么音？",
  phoneme: "哪组字母发这个音？",
  match: "先听左边，再选中文",
  story: "互动故事",
};
const modes: Record<string, Mode> = {
  meaning_en_zh: "meaning",
  meaning_zh_en: "reverse",
  audio_word: "listen",
  audio_meaning: "audioMeaning",
  spelling: "gap",
  recall: "recall",
  dictation: "dictation",
  context: "context",
  phonics: "sound",
};
export function phonicTarget(w: Word, turn?: number): number | undefined {
  const list = w.phonics?.segments;
  if (!list?.length) return undefined;
  const usable: number[] = [];
  list.forEach((segment, i) => {
    if (segment.silent) return;
    if ((segment.phonemes?.length ?? 1) !== 1) return;
    if (!segment.audioReady) return;
    usable.push(i);
  });
  if (!usable.length) return undefined;
  const at =
    turn === undefined
      ? Math.abs(Number(w.tries) || 0) + Math.abs(Number(w.seen) || 0)
      : Math.abs(Number(turn) || 0);
  return usable[at % usable.length];
}
export const CONFUSABLE: Record<string, string[]> = {
  k: ["s", "g", "t"],
  "æ": ["e", "ʌ", "ɑː"],
  "ɪ": ["iː", "e", "ə"],
  "iː": ["ɪ", "eɪ", "e"],
  "ʃ": ["s", "tʃ", "ʒ"],
  "θ": ["t", "f", "s"],
  "ð": ["d", "z", "v"],
  "ʌ": ["ɒ", "æ", "ə"],
  "ʊ": ["uː", "ɔː", "ə"],
  "uː": ["ʊ", "ɔː", "juː"],
  "ɡ": ["k", "dʒ", "b"],
};
export function soundPool(words: Word[]): string[] {
  const pool = new Set<string>();
  for (const word of words)
    for (const segment of word.phonics?.segments ?? []) {
      if (segment.silent || !segment.audioReady) continue;
      if ((segment.phonemes?.length ?? 1) !== 1) continue;
      const text = segment.phoneme.trim().replace(/^\/+|\/+$/g, "");
      if (text) pool.add(text);
    }
  return [...pool];
}
export function soundChoices(answer: string, words: Word[]): string[] {
  const key = (x: string) => x.trim().toLowerCase().replace(/g/g, "ɡ");
  const pool = soundPool(words).filter((x) => key(x) !== key(answer));
  const extra = (CONFUSABLE[key(answer)] || []).filter(
    (x) => key(x) !== key(answer),
  );
  return [...new Set([...pool, ...extra])];
}
export function gapTarget(w: Word): number | undefined {
  const list = w.phonics?.segments;
  if (!list?.length) return undefined;
  const usable: number[] = [];
  list.forEach((segment, i) => {
    if (segment.silent) return;
    if ((segment.phonemes?.length ?? 1) !== 1) return;
    if (!segment.audioReady) return;
    usable.push(i);
  });
  if (!usable.length) return undefined;
  // 先挖辅音组合（ship 的 sh），没有组合再挖最后一段（book 的 k）。
  const digraph = usable.find((i) =>
    ["sh", "ch", "th", "ck", "ph", "wh"].includes(
      list[i].letters.toLowerCase(),
    ),
  );
  return digraph ?? usable[usable.length - 1];
}
export function gapChoices(w: Word, words: Word[]): string[] {
  const list = w.phonics?.segments ?? [];
  const target = gapTarget(w);
  const answer = target === undefined ? "" : list[target].letters.toLowerCase();
  const pool = new Set<string>();
  for (const word of words)
    for (const segment of word.phonics?.segments ?? []) {
      const text = segment.letters.toLowerCase();
      if (text && text !== answer) pool.add(text);
    }
  if (answer.length > 1) {
    for (const text of ["sh", "ch", "th", "ck", "ph"]) if (text !== answer) pool.add(text);
  } else {
    for (const text of ["b", "c", "k", "m", "p", "s", "t"]) if (text !== answer) pool.add(text);
  }
  return [...pool];
}
export function phonicPlaylist(
  units: { file?: string }[],
  mode: "split" | "blend" | "repeat",
  last: "split" | "blend" = "blend",
) {
  const chosen = mode === "repeat" ? last : mode;
  return {
    mode: chosen,
    indices: units
      .map((unit, i) => (unit.file ? i : -1))
      .filter((i) => i >= 0),
    word: chosen === "blend",
  };
}
export function shuffle<T>(values: T[]) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function course(p: Plan, art: Record<string, unknown>) {
  const review =
    !p.settings.dailyNew || new Date(p.date + "T12:00Z").getUTCDay() === 0;
  const words: Word[] = [],
    steps: Step[] = [],
    seen = new Set<string>(),
    fresh: string[] = [],
    turns = new Map<string, number>();
  const nextPart = (w: Word) => {
    const turn = turns.get(w.id) ?? 0;
    turns.set(w.id, turn + 1);
    const base =
      Math.abs(Number(w.tries) || 0) + Math.abs(Number(w.seen) || 0);
    return phonicTarget(w, base + turn);
  };
  // Reserve up to two places for due reviews in a large intake.
  const due = p.items.filter((x) => x.bucket !== "new");
  const items = [
    ...due.slice(0, 2),
    ...p.items.filter((x) => x.bucket === "new"),
    ...due.slice(2),
  ];
  for (const { id, row, bucket, ability } of items) {
    if (
      !row?.word ||
      !row.meaning ||
      !id ||
      (bucket === "new" &&
        (review ||
          fresh.length >= p.settings.dailyNew ||
          fresh.includes(id))) ||
      seen.has(id + "|" + ability)
    )
      continue;
    if (!words.some((x) => x.id === id)) {
      if (words.length >= 8) continue;
      words.push({ ...row, id });
    }
    seen.add(id + "|" + ability);
    if (bucket === "new") {
      fresh.push(id);
      steps.push({ id, mode: "learn" });
    } else {
      const target = nextPart(row);
      let mode = modes[ability] || "meaning";
      if (mode === "context" && !row.verifiedContext) mode = "meaning";
      // 未审核、静音、一对多或缺音素录音时降级为整词练习，不猜映射。
      if (mode === "sound" && target === undefined) mode = "gap";
      steps.push(
        (mode === "sound" || mode === "phoneme") && target !== undefined
          ? { id, mode, part: target }
          : { id, mode },
      );
    }
  }
  for (const id of fresh) {
    const w = words.find((x) => x.id === id)!;
    const pictured = !!art[w.word.toLowerCase()];
    // D03 看词选图，随后 D04 反过来看图选词（无插图时退化为选义）
    steps.push({ id, mode: pictured ? "image" : "meaning" });
    if (pictured) steps.push({ id, mode: "picture" });
  }
  for (const id of fresh) steps.push({ id, mode: "listen" });
  // P20：只对已审核映射出拼读题，先词→音素，再音素→字母片段。
  for (const id of fresh) {
    const w = words.find((x) => x.id === id)!;
    const target = nextPart(w);
    if (target === undefined) continue;
    if (!steps.some((s) => s.id === id && s.mode === "sound"))
      steps.push({ id, mode: "sound", part: target });
    if (!steps.some((s) => s.id === id && s.mode === "phoneme"))
      steps.push({ id, mode: "phoneme", part: target });
  }
  // Transfer a shared initial sound only between words already in this batch.
  const initial = (w: Word) => {
    const segment = w.phonics?.segments?.find(
      (x) => x.start === 0 && !x.silent && x.audioReady,
    );
    return segment ? [segment.letters, segment.phoneme] : undefined;
  };
  for (const w of words) {
    const unit = initial(w);
    if (
      !unit ||
      !unit[0].length ||
      !unit[1] ||
      !w.word.toLowerCase().startsWith(unit[0].toLowerCase())
    )
      continue;
    if (
      !words.some(
        (other) => other.id !== w.id && initial(other)?.[1] === unit[1],
      )
    )
      continue;
    if (!steps.some((s) => s.id === w.id && s.mode === "gap"))
      steps.push({
        id: w.id,
        mode: "gap",
        part: w.phonics?.segments?.findIndex(
          (x) => x.start === 0 && x.letters === unit[0],
        ),
      });
  }
  // D10 单词重组：拼写题后追加一次整词重组，短词不重复拆
  const wordOf = (id: string) => words.find((w) => w.id === id)?.word ?? "";
  const spelled = steps.filter(
    (s) => s.mode === "gap" && /^[a-z]{4,12}$/i.test(wordOf(s.id)),
  );
  for (const s of spelled) {
    const at = steps.findIndex((x) => x === s);
    if (at >= 0) steps.splice(at + 1, 0, { id: s.id, mode: "rebuild" });
  }
  const distinct = words.filter(
    (w, i) => words.findIndex((other) => other.meaning === w.meaning) === i,
  );
  if (distinct.length >= 2)
    steps.push({
      mode: "match",
      id: words[0].id,
      group: distinct.slice(0, 4).map((x) => x.id),
    });
  for (const step of steps) {
    const history = p.evidence?.find((e) => e.id === step.id && e.errors);
    step.reason =
      step.mode === "learn"
        ? "今日新词"
        : history
          ? "上次有误，换个方向再试"
          : fresh.includes(step.id)
            ? "巩固本组新词"
            : "到期复习";
    if (step.mode === "gap" && step.part === undefined)
      step.part = gapTarget(words.find((x) => x.id === step.id)!);
  }
  return { words, steps, review };
}
export function fromScene(
  scene: Scene,
  words: Word[],
  art: Record<string, unknown>,
) {
  const out: Step[] = [];
  for (const node of scene.nodes.slice(0, 12)) {
    const w = words.find(
      (x) => x.word.toLowerCase() === node.data.word?.toLowerCase(),
    );
    if (!w) continue;
    for (const plugin of node.plugins) {
      if (plugin === "listen" && node.template === "audio-choice")
        out.push({ id: w.id, mode: "listen" });
      if (plugin === "image" && node.template === "word-picture")
        out.push({
          id: w.id,
          mode: art[w.word.toLowerCase()] ? "image" : "meaning",
        });
      if (
        plugin === "gap" &&
        node.template === "phonics-lab" &&
        /^[a-z]+$/i.test(w.word)
      )
        out.push({ id: w.id, mode: "gap" });
    }
  }
  return out.slice(0, 12);
}
export function record(
  s: Step,
  w: Word,
  actual: string,
  ok: boolean,
  help: boolean,
  ms: number,
  day: string,
) {
  const kind = s.mode === "match" ? kinds.listen : kinds[s.mode];
  const phonic = w.phonics?.segments?.[s.part ?? 0];
  const phonics = s.mode === "sound" || s.mode === "phoneme";
  return {
    entryType: "word",
    id: w.id,
    base: w.tries,
    rev: w.rev,
    kind,
    contextId: s.mode === "context" ? w.verifiedContext?.id : undefined,
    part:
      s.mode === "sound" || s.mode === "phoneme" ? (s.part ?? 0) : undefined,
    input: (s.mode === "sound" || s.mode === "phoneme"
      ? actual
      : ok
        ? w.word
        : actual.toLowerCase() === w.word.toLowerCase()
          ? ""
          : actual
    ).slice(0, 200),
    seconds: Math.min(600, Math.round(ms / 1000)),
    durationMs: ms,
    at: Math.floor(Date.now() / 1000),
    day,
    help,
    guess: false,
    retry: !!s.retry,
    ability: s.mode === "match" ? "audio_word" : undefined,
    phonicsPhoneme: phonics ? phonic?.phoneme : undefined,
    phonicsLetters: phonics ? phonic?.letters : undefined,
    phonicsStart: phonics ? phonic?.start : undefined,
    phonicsDirection: phonics
      ? s.mode === "sound"
        ? "word_to_sound"
        : "sound_to_word"
      : undefined,
    questionId: crypto.randomUUID(),
  };
}
