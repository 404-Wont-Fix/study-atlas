// E01 拼读映射结构：词 → 字母片段 → 音素的纯逻辑。
// 只做结构校验、旧数据只读转换与缺失清单，不推断音素、不写库。
// 词级映射落在 phonics_segments（见 database/upgrade-11.2-phonics.sql）。

export const PHONICS_FIELDS = Object.freeze([
  {name: 'word', type: 'string', required: true, note: '小写词键，必须能在词库中还原成原词'},
  {name: 'start', type: 'integer', required: true, note: '片段起始下标，0 基，含'},
  {name: 'end', type: 'integer', required: true, note: '片段结束下标，0 基，不含；end>start 且 end<=词长'},
  {name: 'letters', type: 'string', required: true, note: '片段原文，必须等于 word.slice(start,end)'},
  {name: 'phoneme', type: 'string', required: true, note: '主音素（IPA，不含斜杠）；静音写 -，多音用 + 连接'},
  {name: 'phonemes', type: 'string[]', required: false, note: '一个片段对应多个音素时逐项列出，此时只能待审'},
  {name: 'position', type: 'integer', required: false, note: '片段在词内的顺序，从 0 开始，由服务端按 start 重排'},
  {name: 'audio', type: 'string', required: false, note: '音素录音 id，对应 web/audio/<id>.mp3；缺失不得用整词或 TTS 代替'},
  {name: 'accent', type: 'string', required: false, note: '录音口音标记，如 en-GB；通过审核前必须填写'},
  {name: 'silent', type: 'boolean', required: false, note: '静音片段；可以保留结构，但不得进入听辨题'},
  {name: 'status', type: 'string', required: true, note: 'guided 待审 / verified 已通过 / retired 停用'},
  {name: 'origin', type: 'string', required: false, note: 'manual 人工录入 / legacy 由旧 info.parts 只读转换'},
  {name: 'source', type: 'string', required: false, note: '依据来源；通过审核前必须填写'},
  {name: 'note', type: 'string', required: false, note: '审核备注，例如例外词或不建议拆分的原因'},
])

export const ISSUE_LABELS = Object.freeze({
  OUT_OF_RANGE: '越界',
  OVERLAP: '重叠',
  MISMATCH: '错拼',
  GAP: '缺段',
  SILENT: '静音',
  ONE_TO_MANY: '一对多',
  NO_AUDIO: '无录音',
  NO_SOURCE: '缺来源',
  NOT_MAPPED: '未映射',
  LEGACY_ONLY: '仅旧数据',
})

const FATAL = new Set(['OUT_OF_RANGE', 'OVERLAP', 'MISMATCH'])
const WORD_SHAPE = /^[a-z][a-z'-]{0,47}$/

// 与 ui/lesson/audio.ts 的 sounds 值保持一致：只有这些 id 存在真人音素录音。
const AUDIO_IDS = new Set([
  'k', 'ae', 't', 'uh', 'p', 'm', 's', 'b', 'd', 'f', 'n', 'l', 'sh', 'i', 'e',
  'g', 'h', 'r', 'v', 'w', 'y', 'z', 'ch', 'th', 'ng', 'oo', 'oh', 'ow', 'oi',
  'air', 'ear', 'er', 'ure', 'ai', 'ay', 'aa', 'u', 'uu', 'o', 'schwa', 'zh', 'dj', 'ii', 'dh6',
])

// 旧 parts 只给出音素文本，能在录音表里唯一对上时才补 audio；不改变音素本身。
const AUDIO_BY_PHONEME = Object.freeze({
  k: 'k',
  æ: 'ae',
  t: 't',
  ʌ: 'uh',
  p: 'p',
  m: 'm',
  s: 's',
  b: 'b',
  d: 'd',
  f: 'f',
  n: 'n',
  l: 'l',
  ʃ: 'sh',
  ɪ: 'i',
  e: 'e',
})

export function normalizeWord(value) {
  return String(value ?? '').trim().toLowerCase()
}

export function knownAudio(id) {
  return AUDIO_IDS.has(String(id ?? '').trim())
}

export function audioIds() {
  return [...AUDIO_IDS]
}

/** 音素归一：/k/、[k]、i:、g 与 ɡ 都落到同一个比较键。 */
export function normalizePhoneme(value) {
  return String(value ?? '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[[\]]/g, '')
    .replace(/[\sˈˌ.]/g, '')
    .replace(/:/g, 'ː')
    .replace(/g/g, 'ɡ')
    .toLowerCase()
}

/**
 * E03 同音检索：按音素、字母组合或整词查已审片段。
 * entries 为 [{id, word, meaning, seen, segments}]，片段可用 rowSegment 归一。
 * 返回每条词的命中片段、是否入选与排除原因，供实验室样本表与接口共用。
 */
export function searchPhonics(entries = [], {term = '', mode = 'auto', review = false} = {}) {
  const raw = String(term ?? '').trim().toLowerCase()
  const key = normalizePhoneme(raw)
  const rows = []
  const counts = {}
  if (!raw) return {rows, counts}
  const add = reason => { counts[reason] = Number(counts[reason] || 0) + 1 }
  for (const entry of entries) {
    const word = normalizeWord(entry.word)
    const segments = (entry.segments || []).map(rowSegment)
    const valid = segments.filter(x => x.status === 'verified' && !x.silent && x.phonemes.length === 1 && knownAudio(x.audio))
    const matched = valid.filter(segment => {
      if (mode === 'phoneme') return normalizePhoneme(segment.phoneme) === key || String(segment.audio || '').toLowerCase() === raw
      if (mode === 'letters') return segment.letters.toLowerCase().includes(raw)
      if (mode === 'word') return word.includes(raw)
      return normalizePhoneme(segment.phoneme) === key || String(segment.audio || '').toLowerCase() === raw || segment.letters.toLowerCase().includes(raw)
    })
    const reasons = []
    if (!segments.length) reasons.push('未映射')
    else if (!segments.some(x => x.status === 'verified')) reasons.push('未审核')
    if (segments.some(x => x.silent)) reasons.push('静音片段')
    if (segments.some(x => x.status === 'verified' && x.phonemes.length > 1)) reasons.push('一对多')
    if (segments.some(x => x.status === 'verified' && !knownAudio(x.audio))) reasons.push('无录音')
    if (!entry.seen) reasons.push('未学')
    if (!matched.length && !reasons.length) reasons.push(mode === 'phoneme' ? '音素不符' : mode === 'letters' ? '写法不符' : '词不符')
    const included = !!matched.length && (!review || !!entry.seen)
    if (!included) for (const reason of new Set(reasons)) add(reason)
    rows.push({
      id: String(entry.id || ''),
      word,
      meaning: String(entry.meaning || ''),
      seen: !!entry.seen,
      segments: matched.length ? matched : valid,
      included,
      reasons: included ? [] : [...new Set(reasons)],
      reviewBlocked: review && !entry.seen,
    })
  }
  return {rows, counts}
}

function phonemeText(value) {
  return String(value ?? '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[[\]]/g, '')
    .toLowerCase()
}

export function parsePhonemes(value) {
  if (Array.isArray(value)) return value.map(phonemeText).filter(Boolean)
  if (typeof value !== 'string' || !value.trim()) return []
  try {
    const parsed = JSON.parse(value)
    if (Array.isArray(parsed)) return parsed.map(phonemeText).filter(Boolean)
  } catch {
    /* 不是 JSON 时按 + 分隔处理 */
  }
  return value.split('+').map(phonemeText).filter(Boolean)
}

function issue(code, at, field, message) {
  return {code, label: ISSUE_LABELS[code] || code, at: Number.isInteger(at) ? at : null, field, message, fatal: FATAL.has(code)}
}

/**
 * 校验一组片段是否描述得清一个词。
 * 致命（越界 / 重叠 / 错拼）不可入库；其余只做标记，交由审核决定。
 */
export function validateSegments(word, segments) {
  const key = normalizeWord(word)
  const list = Array.isArray(segments) ? segments : []
  const fatal = []
  const flags = []
  if (!WORD_SHAPE.test(key)) {
    fatal.push(issue('MISMATCH', null, 'word', '词键需为小写英文，长度 1–48'))
    return {ok: false, word: key, segments: [], fatal, flags, flagsOnly: []}
  }
  const clean = []
  list.forEach((item, index) => {
    const start = Number(item?.start)
    const end = Number(item?.end)
    const letters = String(item?.letters ?? '').trim().toLowerCase()
    const phonemes = parsePhonemes(item?.phonemes ?? item?.phoneme)
    const at = Number.isInteger(start) ? start : index
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > key.length) {
      fatal.push(issue('OUT_OF_RANGE', at, 'end', `片段 [${start},${end}) 超出 ${key} 的范围`))
      return
    }
    if (letters !== key.slice(start, end)) {
      fatal.push(issue('MISMATCH', start, 'letters', `letters「${letters}」与 ${key} 的 [${start},${end})「${key.slice(start, end)}」不符`))
      return
    }
    if (!phonemes.length) {
      fatal.push(issue('MISMATCH', start, 'phoneme', '缺少音素'))
      return
    }
    const silent = phonemes[0] === '-' || !!item?.silent
    const audio = String(item?.audio ?? '').trim().toLowerCase()
    const accent = String(item?.accent ?? '').trim()
    const status = ['guided', 'verified', 'retired'].includes(item?.status) ? item.status : 'guided'
    const origin = item?.origin === 'legacy' ? 'legacy' : 'manual'
    const segment = {
      start, end, letters,
      phoneme: phonemes.join('+'),
      phonemes,
      audio,
      accent,
      silent,
      status,
      origin,
      source: String(item?.source ?? '').trim().slice(0, 120),
      note: String(item?.note ?? '').trim().slice(0, 240),
    }
    clean.push(segment)
    if (silent) flags.push(issue('SILENT', start, 'phoneme', `${letters} 标为静音，不得进入听辨题`))
    if (phonemes.length > 1) flags.push(issue('ONE_TO_MANY', start, 'phonemes', `${letters} 对应 ${phonemes.length} 个音素，只能待审`))
    if (!audio) flags.push(issue('NO_AUDIO', start, 'audio', `${letters} 未绑定音素录音`))
    else if (!knownAudio(audio)) flags.push(issue('NO_AUDIO', start, 'audio', `录音 id「${audio}」不在可用录音清单`))
    if (!segment.source) flags.push(issue('NO_SOURCE', start, 'source', `${letters} 缺少依据来源`))
  })
  clean.sort((a, b) => a.start - b.start || a.end - b.end)
  for (let i = 1; i < clean.length; i++) {
    const prev = clean[i - 1]
    const now = clean[i]
    if (prev.end > now.start) fatal.push(issue('OVERLAP', now.start, 'start', `[${prev.start},${prev.end}) 与 [${now.start},${now.end}) 重叠`))
  }
  if (!fatal.length) {
    let cursor = 0
    for (const segment of clean) {
      if (segment.start > cursor) flags.push(issue('GAP', cursor, 'start', `${key.slice(cursor, segment.start)} 没有映射，需人工确认或保留为不拆`))
      cursor = Math.max(cursor, segment.end)
    }
    if (cursor < key.length) flags.push(issue('GAP', cursor, 'start', `${key.slice(cursor)} 没有映射，需人工确认或保留为不拆`))
  }
  const positioned = clean.map((segment, index) => ({...segment, position: index}))
  return {ok: !fatal.length, word: key, segments: positioned, fatal, flags, flagsOnly: flags}
}

/** 通过审核的门槛：结构可信 + 有来源 + 可播录音 + 一对一。
 * 静音片段允许随词通过审核，只保留结构，不进听辨题；一对多必须拆清楚后才能通过。 */
export function verifyGate(word, segments) {
  const checked = validateSegments(word, segments)
  const blocked = checked.fatal.slice()
  if (!checked.segments.length) blocked.push(issue('NOT_MAPPED', null, 'start', '没有任何片段，不能通过'))
  for (const segment of checked.segments) {
    if (!segment.source || segment.source.startsWith('legacy:')) blocked.push(issue('NO_SOURCE', segment.start, 'source', `${segment.letters} 缺少依据来源`))
    if (segment.silent) continue
    if (segment.phonemes.length !== 1) blocked.push(issue('ONE_TO_MANY', segment.start, 'phonemes', `${segment.letters} 对应多个音素，不能直接通过`))
    if (!knownAudio(segment.audio)) blocked.push(issue('NO_AUDIO', segment.start, 'audio', `${segment.letters} 缺少可用音素录音`))
    if (!segment.accent) blocked.push(issue('NO_SOURCE', segment.start, 'accent', `${segment.letters} 缺少口音标记`))
  }
  if (checked.flags.some(x => x.code === 'GAP')) blocked.push(issue('GAP', null, 'start', '还有字母没有映射'))
  return {ok: !blocked.length, blocked}
}

/**
 * 旧 info.parts 只读转换：[[letters, phoneme], ...] → segments。
 * 只转换，不修正，不落库，status 固定 guided。
 */
export function legacySegments(word, parts) {
  const key = normalizeWord(word)
  if (!Array.isArray(parts) || !parts.length) return {segments: [], issues: []}
  let cursor = 0
  const raw = []
  for (const part of parts.slice(0, 24)) {
    if (!Array.isArray(part)) continue
    const letters = String(part[0] ?? '').trim().toLowerCase()
    const phoneme = String(part[1] ?? '').trim()
    if (!letters) continue
    raw.push({
      start: cursor,
      end: cursor + letters.length,
      letters,
      phoneme,
      phonemes: phoneme.split('+').map(phonemeText).filter(Boolean),
      audio: AUDIO_BY_PHONEME[phonemeText(phoneme)] || '',
      accent: '',
      silent: phonemeText(phoneme) === '-',
      status: 'guided',
      origin: 'legacy',
      source: 'legacy:info.parts',
      note: '',
    })
    cursor += letters.length
  }
  const checked = validateSegments(key, raw)
  const issues = [...checked.fatal, ...checked.flags]
  if (cursor !== key.length) issues.push(issue('MISMATCH', cursor, 'letters', `旧 parts 拼出 ${key.slice(0, cursor)}，与 ${key} 不完整相符`))
  return {segments: checked.segments, issues, fatal: checked.fatal}
}

function rowSegment(row) {
  const phonemes = parsePhonemes(row.phonemes?.length ? row.phonemes : row.phoneme)
  return {
    start: Number(row.start),
    end: Number(row.end),
    letters: String(row.letters || ''),
    phoneme: String(row.phoneme || '').trim() || phonemes.join('+'),
    phonemes,
    position: Number(row.position) || 0,
    audio: String(row.audio || '').trim(),
    accent: String(row.accent || '').trim(),
    silent: !!row.silent,
    status: String(row.status || 'guided'),
    origin: row.origin === 'legacy' ? 'legacy' : 'manual',
    source: String(row.source || ''),
    note: String(row.note || ''),
    audioReady: knownAudio(row.audio),
  }
}

/** 学习端可见范围：只给已通过审核、非静音、单音素、可播的片段。 */
export function learnerMap(rows = []) {
  const byWord = new Map()
  for (const row of rows) {
    const segment = rowSegment(row)
    if (segment.status !== 'verified' || segment.silent || segment.phonemes.length !== 1) continue
    const word = normalizeWord(row.word)
    if (!byWord.has(word)) byWord.set(word, [])
    if (!byWord.get(word).some(x => x.start === segment.start && x.end === segment.end))
      byWord.get(word).push(segment)
  }
  const out = new Map()
  for (const [word, segments] of byWord) {
    segments.sort((a, b) => a.start - b.start)
    if (segments.length) out.set(word, segments.map((x, i) => ({...x, position: i})))
  }
  return out
}

export function learnerMapPayload(rows = []) {
  const out = {}
  for (const [word, segments] of learnerMap(rows)) out[word] = segments
  return out
}

/**
 * 审核视图：把已入库映射与旧 parts 合并成一词一行，并给出缺失清单。
 * rows 按 word 分组传入，legacy 按词传入。
 */
export function auditRows(entries = []) {
  const rows = []
  const missing = []
  for (const entry of entries) {
    const word = normalizeWord(entry.word)
    const mapping = (entry.rows || []).map(rowSegment)
    const legacy = entry.legacy?.segments || []
    const legacyIssues = entry.legacy?.issues || []
    const segments = mapping.length ? mapping : legacy
    const origin = mapping.length ? 'mapping' : legacy.length ? 'legacy' : 'none'
    const verified = mapping.length > 0 && mapping.every(x => x.status === 'verified')
    const issues = mapping.length ? [] : legacyIssues
    if (mapping.length) {
      const checked = validateSegments(word, mapping)
      issues.push(...checked.fatal, ...checked.flags)
    }
    const audioMissing = segments.filter(x => !knownAudio(x.audio)).map(x => x.letters)
    const sourceMissing = segments.filter(x => !x.source || String(x.source).startsWith('legacy:')).map(x => x.letters)
    if (!segments.length) missing.push({word, code: 'NOT_MAPPED', detail: '没有字母片段映射'})
    else if (origin === 'legacy') missing.push({word, code: 'LEGACY_ONLY', detail: '只有旧 info.parts，尚未审核入库'})
    else if (!verified) missing.push({word, code: 'NOT_MAPPED', detail: '存在但尚未通过审核'})
    if (audioMissing.length) missing.push({word, code: 'NO_AUDIO', detail: audioMissing.join('、') + ' 缺少音素录音'})
    if (segments.some(x => x.silent)) missing.push({word, code: 'SILENT', detail: '含静音片段，需人工确认'})
    if (segments.some(x => x.phonemes.length > 1)) missing.push({word, code: 'ONE_TO_MANY', detail: '存在一对多片段'})
    if (issues.some(x => x.code === 'GAP')) missing.push({word, code: 'GAP', detail: '存在未覆盖字母'})
    rows.push({
      word,
      origin,
      status: verified ? 'verified' : segments.length ? 'guided' : 'missing',
      verified,
      segments,
      issues,
      audioMissing,
      sourceMissing,
    })
  }
  const counts = {}
  for (const item of missing) counts[item.code] = Number(counts[item.code] || 0) + 1
  return {rows, missing, counts}
}


