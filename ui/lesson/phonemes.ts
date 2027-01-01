// E02 录音资产清点：音素 / 字母名 / /ð/ 备选与播放可用性判定。
// 数据与 web/js/core/sounds.js、web/audio/credits.txt 对齐；只在前端使用，不写数据库。
export type AssetKind = "phoneme" | "letter" | "example" | "legacy";
export type ReviewState = "ok" | "pending";
export type PhonemeAsset = {
  symbol: string;
  file: string;
  example: string;
  tip: string;
  group: string;
  accent: string;
  credit: string;
  kind: AssetKind;
  review: ReviewState;
  note?: string;
};
export type ProbeState = "ok" | "missing" | "empty" | "format";
export type ProbeResult = {
  state: ProbeState;
  bytes?: number;
  durationMs?: number;
  contentType?: string;
};
export type PlayState = "playable" | "pending" | "none";

const BUZZ = "Buzzphonics · MIT";
const COMMONS = "Wikimedia Commons · CC BY-SA 3.0";

const phonemeRows: [
  symbol: string,
  file: string,
  example: string,
  tip: string,
  credit: string,
][] = [
  ["iː", "ii", "see", "嘴角向两侧拉，舌前部抬高，声音保持一拍。", COMMONS],
  ["ɪ", "i", "sit", "口腔放松，比长音更开、更短，不要拖长。", COMMONS],
  ["e", "e", "bed", "下巴略降，舌尖靠下齿，嘴角轻展。", COMMONS],
  ["æ", "ae", "cat", "张口比/e/大，舌前部压低，声音不要滑动。", COMMONS],
  ["ʌ", "uh", "cup", "双唇放松，舌身居中偏低，短促发声。", COMMONS],
  ["ɑː", "aa", "car", "张大嘴，舌头平放偏后，保持长音。", COMMONS],
  ["ɒ", "o", "dog", "舌后部压低，嘴唇略圆，声音短。", COMMONS],
  ["ɔː", "oo", "door", "嘴唇圆而不紧，舌后部稍抬，保持长音。", COMMONS],
  ["ʊ", "u", "book", "双唇微圆，舌头放松，不要拉长。", COMMONS],
  ["uː", "uu", "food", "双唇向前收圆，舌身抬高，声音平稳延长。", COMMONS],
  ["ɜː", "er", "bird", "唇形自然，舌身居中，保持长音，不卷舌。", COMMONS],
  ["ə", "schwa", "about", "下巴放松，舌头不使劲，在弱读音节轻轻带过。", COMMONS],
  ["eɪ", "ay", "day", "从/e/向/ɪ/滑，嘴慢慢合小，一拍完成。", "Chris Melville · Public domain"],
  ["aɪ", "ai", "my", "先大开口，再向/ɪ/滑，舌前部抬起。", "Shtooka · CC BY 3.0 US"],
  ["ɔɪ", "oi", "boy", "从圆唇的/ɔ/滑向/ɪ/，嘴角舒展。", COMMONS],
  ["əʊ", "oh", "go", "从中性唇形开始，滑向/ʊ/时收圆双唇。", COMMONS],
  ["aʊ", "ow", "now", "先张大口，向/ʊ/滑动，末尾嘴唇收圆。", "Lingua Libre · CC0"],
  ["ɪə", "ear", "ear", "从松短的/ɪ/向中央的/ə/滑，不加卷舌。", "Chris Melville · Public domain"],
  ["eə", "air", "air", "从较开的前元音滑向/ə/。现代英音也常读成一个长元音。", "Lingua Libre · CC0"],
  ["ʊə", "ure", "cure", "从微圆唇的/ʊ/向/ə/滑。传统音，现代英音常并入/ɔː/。", "Lingua Libre · CC0"],
  ["p", "p", "pen", "双唇闭住再突然松开，送气，不附加元音。", BUZZ],
  ["b", "b", "bag", "像/p/一样先闭唇，放开时带声，送气较弱。", BUZZ],
  ["t", "t", "tea", "舌尖抵上齿龈，短暂堵气后弹开。", BUZZ],
  ["d", "d", "dog", "舌尖贴上齿龈再放开，带声，不加尾音。", BUZZ],
  ["k", "k", "cat", "舌后部顶住软腭，迅速放气。", BUZZ],
  ["ɡ", "g", "go", "舌后部先封住气流再放开，带声。", BUZZ],
  ["f", "f", "fish", "上齿轻触下唇，留缝持续吹气。", BUZZ],
  ["v", "v", "van", "上齿轻碰下唇，让气流摩擦并带声。", BUZZ],
  ["θ", "th", "thin", "舌尖轻放上下齿间，向外送气，不要咬紧。", BUZZ],
  ["ð", "dh6", "this", "舌尖靠上下齿之间，轻吹并带声。", COMMONS],
  ["s", "s", "see", "舌尖靠近上齿龈，气流从窄缝通过，嘴不圆。", BUZZ],
  ["z", "z", "zoo", "保持/s/舌位，让喉部轻振。", BUZZ],
  ["ʃ", "sh", "ship", "舌前部略向后收，嘴唇微圆，持续送气。", BUZZ],
  ["ʒ", "zh", "vision", "保持/ʃ/的位置，送气时带声。", "Peter Isotalo · CC BY-SA 3.0"],
  ["h", "h", "he", "口腔准备好下一个元音，轻呼气，不刮喉咙。", BUZZ],
  ["tʃ", "ch", "chair", "先堵气，接着放开成/ʃ/，一次完成。", BUZZ],
  ["dʒ", "dj", "job", "先堵气再摩擦放开，动作连贯并带声。", BUZZ],
  ["m", "m", "my", "双唇合拢，声音从鼻腔出来。", BUZZ],
  ["n", "n", "no", "舌尖贴上齿龈，声音从鼻腔出来。", BUZZ],
  ["ŋ", "ng", "sing", "后舌贴软腭，鼻腔共鸣，末尾不加/ɡ/。", BUZZ],
  ["l", "l", "leg", "舌尖碰上齿龈，让气流从舌两侧通过。", BUZZ],
  ["r", "r", "red", "舌尖略向后抬，别碰上腭，直接滑向元音。", BUZZ],
  ["w", "w", "we", "双唇先收圆再迅速打开，别咬下唇。", BUZZ],
  ["j", "y", "yes", "舌前部靠近硬腭，迅速滑向后面的元音。", BUZZ],
];

const groupOf = (symbol: string, index: number) =>
  index < 12
    ? "单元音"
    : index < 20
      ? "双元音"
      : /[ptkfθsʃh]/.test(symbol)
        ? "清辅音"
        : "浊辅音";

export const PHONEMES: PhonemeAsset[] = phonemeRows.map(
  ([symbol, file, example, tip, credit], index) => ({
    symbol,
    file,
    example,
    tip,
    group: groupOf(symbol, index),
    accent: "en-GB",
    credit,
    // /ð/ 的 dh6 来源清楚但还没有人逐条听审，固定标“待核验”。
    review: symbol === "ð" ? "pending" : "ok",
    kind: "phoneme",
  }),
);

// /ð/ 的其他录音：旧版别名与真人例词，只做对照试听，不参与音素题。
export const VARIANTS: PhonemeAsset[] = [
  {
    symbol: "ð",
    file: "dh5",
    example: "this",
    tip: "旧版词首片段，曾慢放，已停用；仅保留对照。",
    group: "浊辅音",
    accent: "en-US",
    credit: "Muke · Public domain",
    kind: "legacy",
    review: "pending",
    note: "旧版别名，已停用",
  },
  {
    symbol: "ð",
    file: "this6",
    example: "this",
    tip: "真人例词录音，可作 /ð/ 的整词对照。",
    group: "浊辅音",
    accent: "en-US",
    credit: "Dabblequeen · CC0",
    kind: "example",
    review: "ok",
    note: "真人例词，仅对照试听",
  },
];

const letterRows: [letter: string, symbol: string, example: string, tip: string][] = [
  ["A", "eɪ", "apple", "从半开口滑向微笑口形"],
  ["B", "biː", "bag", "双唇先闭合再发长音"],
  ["C", "siː", "cat", "先送出细气流，也可在 city 中读 /s/"],
  ["D", "diː", "dog", "舌尖先轻抵上齿龈"],
  ["E", "iː", "egg", "嘴角展开，保持长音"],
  ["F", "ef", "fish", "末尾上齿轻触下唇"],
  ["G", "dʒiː", "go", "名称起音有摩擦，giant 中也读 /dʒ/"],
  ["H", "eɪtʃ", "hat", "先读 A，再以短促的 /tʃ/ 收尾"],
  ["I", "aɪ", "it", "张口后滑向短音，不要读成 E"],
  ["J", "dʒeɪ", "job", "先堵气再摩擦，接 A 的名称音"],
  ["K", "keɪ", "key", "抬起舌后部，放气后接 A"],
  ["L", "el", "leg", "末尾舌尖轻贴齿龈，不加元音"],
  ["M", "em", "my", "以闭唇鼻音结束"],
  ["N", "en", "no", "末尾舌尖抵上齿龈，双唇分开"],
  ["O", "əʊ", "hot", "嘴唇从放松滑到收圆"],
  ["P", "piː", "pen", "双唇放开时送气"],
  ["Q", "kjuː", "queen", "由 /k/ 滑向 /juː/，例词中 qu 合读 /kw/"],
  ["R", "ɑː", "red", "英式名称音张口拉长，末尾不卷舌"],
  ["S", "es", "sun", "末尾持续送气，喉咙不振动"],
  ["T", "tiː", "tea", "舌尖弹开后发长音"],
  ["U", "juː", "cup", "从 /j/ 滑到圆唇长音"],
  ["V", "viː", "van", "上齿轻碰下唇，发声后接长音"],
  ["W", "ˈdʌbəljuː", "we", "分成三拍，第一拍重"],
  ["X", "eks", "box", "末尾 /k/ 和 /s/ 连起来"],
  ["Y", "waɪ", "yes", "圆唇起音，接 I 的名称音"],
  ["Z", "zed", "zoo", "英式读法，末尾用 /d/ 收住"],
];

export const LETTERS: PhonemeAsset[] = letterRows.map(
  ([letter, symbol, example, tip], index) => ({
    symbol,
    file: "letter" + index,
    example,
    tip,
    group: "字母名称",
    accent: "en-GB",
    credit: "Robotnick2 · CC BY-SA 3.0",
    kind: "letter",
    review: "ok",
    note: letter + " 的字母名，不用于音素题",
  }),
);

export const AUDIO_ASSETS: PhonemeAsset[] = [
  ...PHONEMES,
  ...VARIANTS,
  ...LETTERS,
];

const byFile = new Map(AUDIO_ASSETS.map((asset) => [asset.file, asset]));
const bySymbol = new Map<string, PhonemeAsset>();
for (const asset of PHONEMES) {
  const key = normalizeSymbol(asset.symbol);
  if (!bySymbol.has(key)) bySymbol.set(key, asset);
}

/** 音标写法有很多等价形式：/k/、[k]、i:、ɡ/g 都归一到一个查询键。 */
export function normalizeSymbol(value: string): string {
  return String(value ?? "")
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/[[\]]/g, "")
    .replace(/[\sˈˌ.]/g, "")
    .replace(/:/g, "ː")
    .replace(/g/g, "ɡ")
    .toLowerCase();
}

export function assetByFile(file: string): PhonemeAsset | undefined {
  return byFile.get(String(file ?? "").trim());
}

/** 只接受音素符号；字母名与文件 id 不能当音素查。 */
export function phonemeOf(symbol: string): PhonemeAsset | undefined {
  const key = normalizeSymbol(symbol);
  if (!key || key.startsWith("letter")) return undefined;
  return bySymbol.get(key);
}

export function phonemeFile(symbol: string): string | undefined {
  return phonemeOf(symbol)?.file;
}

export function audioUrl(file: string): string {
  return "/audio/" + file + ".mp3";
}

export function isLetterFile(file: string): boolean {
  return /^letter\d+$/.test(String(file ?? "").trim());
}

/** 纯分类器，浏览器与 Node 断言共用。 */
export function classifyProbe(input: {
  status?: number;
  bytes?: number;
  durationMs?: number;
  contentType?: string;
  error?: boolean;
}): ProbeResult {
  if (input.status === 0 || input.status === 404 || input.status === 410)
    return { state: "missing" };
  if (input.status !== undefined && input.status >= 400)
    return { state: "missing" };
  const bytes = Number(input.bytes ?? -1);
  if (bytes === 0) return { state: "empty", bytes: 0 };
  if (input.error) return { state: "format" };
  const type = String(input.contentType || "").toLowerCase();
  if (type && !/^audio\//.test(type) && !type.includes("octet-stream"))
    return { state: "format", bytes, contentType: type };
  const durationMs = Number(input.durationMs ?? 0);
  if (durationMs <= 0)
    return { state: "empty", bytes: bytes < 0 ? undefined : bytes, durationMs: 0 };
  return {
    state: "ok",
    bytes: bytes < 0 ? undefined : bytes,
    durationMs,
    contentType: type || undefined,
  };
}

export function playState(asset: PhonemeAsset, probe?: ProbeResult): PlayState {
  if (probe && probe.state !== "ok") return "none";
  if (asset.review === "pending") return "pending";
  return "playable";
}

export const PLAY_LABEL: Record<PlayState, string> = {
  playable: "可播",
  pending: "待核验",
  none: "暂无录音",
};

export function reasonText(state: ProbeState): string {
  if (state === "missing") return "这一段缺少录音文件，先听整词";
  if (state === "empty") return "这一段录音为空，先听整词";
  if (state === "format") return "这一段录音格式不支持，先听整词";
  return "";
}
