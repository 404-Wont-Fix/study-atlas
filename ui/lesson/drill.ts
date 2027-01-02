import type { PhonicSegment } from "./course";
export type DrillRow = {
  id: string;
  word: string;
  meaning: string;
  segments: PhonicSegment[];
};
export type DrillHit = { w: DrillRow; s: PhonicSegment };
export type DrillKind = "示范" | "听写" | "辨音" | "找字母";
export type DrillTurn = DrillHit & {
  kind: DrillKind;
  options: string[];
  answer: string;
};
const SOUNDS = [
  "iː", "ɪ", "e", "æ", "ʌ", "ɑː", "ɒ", "ɔː", "ʊ", "uː", "ɜː", "ə",
  "eɪ", "aɪ", "ɔɪ", "əʊ", "aʊ", "ɪə", "eə", "ʊə", "p", "b", "t", "d",
  "k", "ɡ", "f", "v", "θ", "ð", "s", "z", "ʃ", "ʒ", "h", "tʃ", "dʒ",
  "m", "n", "ŋ", "l", "r", "w", "j",
];
function shuffle<T>(values: T[]) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** E07：示范 → 同音异词 → 换位置 → 反向选择 → 延后复测。 */
export function buildDrill(hits: DrillHit[], retry?: DrillHit): DrillTurn[] {
  const out: DrillTurn[] = [];
  function add(h: DrillHit, kind: DrillKind) {
    const sound = kind === "辨音",
      answer = sound ? h.s.phoneme : h.s.letters;
    const pool = sound
      ? SOUNDS
      : [
          ...h.w.segments.map((x) => x.letters),
          ...(answer.length > 1
            ? ["ch", "sh", "th", "ck", "ph"]
            : ["b", "p", "c", "s", "m", "t"]),
        ];
    const distractors = shuffle(
      [...new Set(pool)].filter(
        (x) => x.toLowerCase() !== answer.toLowerCase(),
      ),
    ).slice(0, 3);
    out.push({
      ...h,
      kind,
      answer,
      options: shuffle([answer, ...distractors]),
    });
  }
  const a = hits[0];
  if (!a) return out;
  add(a, "示范");
  const others = hits.filter((x) => x.w.id !== a.w.id);
  const shift = hits.find(
    (x) => x.w.id === a.w.id && x.s.start !== a.s.start,
  );
  if (others[0]) add(others[0], "听写");
  if (shift) add(shift, "听写");
  else if (others[1]) add(others[1], "听写");
  add(a, "找字母");
  add(retry ?? others[0] ?? a, "听写");
  return out;
}
