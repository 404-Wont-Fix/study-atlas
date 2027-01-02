import {abilityForEvent, CORE_ABILITIES, isCoreAbility} from './abilities.js'
import {computeMastery, abilityMastered} from './mastery.js'
import {soloReason} from './reason.js'
import {reviewAbility} from './scheduler.js'

const MIRROR_KEYS = [
  ['meaning_en_zh', '词义认读'],
  ['meaning_zh_en', '中选英'],
  ['context', '语境'],
  ['spelling', '拼写'],
  ['recall', '独立回忆'],
  ['audio_word', '听音选词'],
  ['audio_meaning', '听音选义'],
  ['dictation', '听写'],
  ['phonics', '自然拼读'],
]

const CROSS_DAY_ABILITIES = new Set(['meaning_en_zh', 'meaning_zh_en', 'context', 'recall'])

function parse(value, fallback) {
  try {
    const out = typeof value === 'string' ? JSON.parse(value) : value
    return out ?? fallback
  } catch {
    return fallback
  }
}

function rowKey(entryType, id, ability, form = '') {
  return entryType + ':' + id + ':' + ability + ':' + form
}

function blankRow(entryType, id, ability, form = '') {
  return {
    word_id: entryType === 'word' ? id : null,
    phrase_id: entryType === 'phrase' ? id : null,
    ability,
    form,
    n: 0,
    good: 0,
    errors: 0,
    first_result: null,
    solo: 0,
    streak: 0,
    best_streak: 0,
    last_at: null,
    last_solo_at: null,
    last_round: null,
    weak: 0,
    lapses: 0,
    due: 0,
    mastered: 0,
    difficulty: 0,
    stability: 0,
    retrievability: 0,
    fsrs_state: 0,
    reps: 0,
    scheduled_days: 0,
    learning_steps: 0,
    last_review: null,
    error_types: '{}',
    bad_positions: '[]',
    solo_days: 0,
    last_solo_day: null,
    context_solos: 0,
    solo_contexts: '[]',
    legacy: 0,
    legacy_merged: 0,
  }
}

function phonemeOf(value) {
  return String(value ?? '').trim().replace(/^\/+|\/+$/g, '').replace(/[[\]]/g, '').toLowerCase()
}

function inputOk(entry, ability, event) {
  if (event.skip || event.unknown || event.kind === '初识') return false
  const input = String(event.input ?? '').trim().toLowerCase()
  const answer = String(entry.word ?? '').trim().toLowerCase()
  if (ability === 'phonics') {
    const part = Number(event.part)
    const mapped = entry.phonics?.segments?.[Number.isInteger(part) ? part : 0]?.phoneme
    const parts = parse(entry.info, {})?.parts
    const expected = mapped ?? parts?.[Number.isInteger(part) ? part : 0]?.[1]
    return phonemeOf(expected).length > 0 && phonemeOf(expected) === phonemeOf(input)
  }
  return input.length > 0 && input === answer
}

function mirrorState(rows) {
  const state = {}
  for (const [code, label] of MIRROR_KEYS) {
    const row = rows.get(code + ':')
    if (row) state[label] = {
      at: row.last_at,
      round: row.last_round,
      streak: row.streak,
      weak: row.weak,
      n: row.n,
      solo: row.solo,
      errors: row.errors,
      due: row.due,
    }
  }
  return state
}

function legacyFields(rows, entry) {
  const spelling = rows.get('spelling:')
  const recall = rows.get('recall:')
  const tries = Number(spelling?.n || 0) + Number(recall?.n || 0)
  const errors = Number(spelling?.errors || 0) + Number(recall?.errors || 0)
  const recalls = Number(spelling?.solo || 0) + Number(recall?.solo || 0)
  let level = Number(entry.level) || 0
  if (Number(recall?.streak) >= 2) level = 4
  else if (Number(spelling?.streak) >= 2) level = Math.max(3, level)
  const core = CORE_ABILITIES.map(code => rows.get(code + ':')).filter(row => row && Number(row.due) > 0)
  const due = core.length ? Math.min(...core.map(r => Number(r.due) || Infinity)) : 0
  return {
    tries,
    errors,
    recalls,
    level,
    streak: Math.max(Number(spelling?.streak) || 0, Number(recall?.streak) || 0),
    due: Number.isFinite(due) ? due : 0,
  }
}

export async function processLearningBatch({events, entries, abilities, desiredRetention=0.9, now, batch, session, round}) {
  const logs = []
  const reasons = []
  const entryRows = new Map()
  const touched = new Set()
  const getRows = key => {
    if (!entryRows.has(key)) {
      const rows = new Map()
      for (const [mapKey, row] of abilities) {
        const prefix = key + ':'
        if (mapKey.startsWith(prefix)) rows.set(mapKey.slice(prefix.length), row)
      }
      entryRows.set(key, rows)
    }
    return entryRows.get(key)
  }

  for (let index = 0; index < events.length; index++) {
    const event = events[index]
    const entryType = event.entryType === 'phrase' ? 'phrase' : 'word'
    const entry = entries.get(entryType + ':' + event.id)
    if (!entry) throw new Error('词条不存在：' + event.id)
    const ability = abilityForEvent(event)
    const firstLook = event.kind === '初识'
    const form = String(event.form || '')
    const at = Math.max(1, Math.min(now, Number(event.at) || now))
    const durationMs = Math.max(0, Math.min(120000, Number(event.durationMs) || (Number(event.seconds) || 0) * 1000))
    const day = event.day
    const fresh = entry.seen ? 0 : 1
    const entryKey = entryType + ':' + event.id
    const rows = getRows(entryKey)
    const row = ability ? (rows.get(ability + ':' + form) || blankRow(entryType, event.id, ability, form)) : null
    const prev = row ? {...row} : null
    let ok = false
    let reason = 'first_exposure'
    if (ability) {
      ok = inputOk(entry, ability, event)
      reason = soloReason({
        firstLook: false,
        fresh,
        skip: !!event.skip || !!event.unknown,
        retry: !!event.retry,
        guess: !!event.guess,
        help: !!event.help,
        ok,
        study: !!event.study,
        prev,
        at,
        round,
      })
    } else {
      reason = 'first_exposure'
    }
    const solo = ok && reason === 'independent_correct'
    const masteryBefore = Number(entry.mastery) || 0
    if (fresh || !entry.met) entry.met = at
    entry.seen = 1
    entry.last = at
    touched.add(entryKey)

    if (ability && row) {
      const firstResult = row.first_result === null || row.first_result === undefined ? +ok : row.first_result
      const streak = solo ? Number(row.streak || 0) + 1 : 0
      const soloDays = solo && day && day !== row.last_solo_day ? Number(row.solo_days || 0) + 1 : Number(row.solo_days || 0)
      const contextIds = parse(row.solo_contexts, [])
      let contextSolos = Number(row.context_solos) || 0
      if (ability === 'context' && solo && (event.contextId || event.context_id) && !contextIds.includes(event.contextId || event.context_id)) {
        contextIds.push(event.contextId || event.context_id)
        contextSolos++
      }
      const errorTypes = parse(row.error_types, {})
      if (!ok) {
        const type = String(event.errorType || (ability === 'spelling' ? '拼写错误' : '未答对')).slice(0, 20)
        errorTypes[type] = Number(errorTypes[type] || 0) + 1
      }
      Object.assign(row, {
        n: Number(row.n || 0) + 1,
        good: Number(row.good || 0) + Number(ok),
        errors: Number(row.errors || 0) + Number(!ok),
        first_result: firstResult,
        solo: Number(row.solo || 0) + Number(solo),
        streak,
        best_streak: Math.max(Number(row.best_streak || 0), streak),
        last_at: at,
        last_solo_at: solo ? at : row.last_solo_at,
        last_round: round,
        weak: !ok || event.help || event.guess ? 1 : solo ? 0 : Number(row.weak || 0),
        solo_days: soloDays,
        last_solo_day: solo ? day : row.last_solo_day,
        context_solos: contextSolos,
        solo_contexts: JSON.stringify(contextIds.slice(-20)),
        error_types: JSON.stringify(errorTypes),
        bad_positions: JSON.stringify(Array.isArray(event.badPositions) ? event.badPositions.slice(0, 20) : parse(row.bad_positions, [])),
      })
      const effective = !event.skip && !event.unknown && !event.retry && !event.study && reason !== 'same_round' && reason !== 'too_soon'
      if (effective) {
        const reviewed = await reviewAbility(ability, row, {desiredRetention,
          at,
          ok,
          solo,
          help: !!event.help,
          guess: !!event.guess,
          durationMs,
          cardKey: rowKey(entryType, event.id, ability, form),
        })
        Object.assign(row, reviewed)
      } else if (firstLook || event.study) {
        row.due = at + (ok ? 600 : 60)
      } else if (!ok || event.skip || event.unknown) {
        row.due = at + 60
      } else if (!row.due) {
        row.due = at + 600
      }
      if (solo && CROSS_DAY_ABILITIES.has(ability) && Number(row.solo_days) < 2) {
        row.due = at + 86400
      }
      row.mastered = abilityMastered(row) ? 1 : 0
      rows.set(ability + ':' + form, row)
      touched.add(entryKey)
    }

    const baseAbilities = {}
    for (const [key, rowValue] of rows) {
      const [code, rowForm] = key.split(':')
      if (!rowForm) baseAbilities[code] = rowValue
    }
    const masteryAfter = computeMastery({abilities: baseAbilities, met: entry.met})
    entry.mastery = masteryAfter

    logs.push({
      event_key: batch + ':' + index,
      batch,
      session_id: session,
      round_id: round,
      entry_type: entryType,
      entry_id: event.id,
      word_id: entryType === 'word' ? event.id : null,
      ability: ability || 'exposure',
      kind: event.kind || '',
      form,
      fresh,
      day,
      at,
      ok: +ok,
      solo: +solo,
      reason,
      retry: +!!event.retry,
      stage: event.stage || null,
      question_id: event.questionId || null,
      context_id: event.contextId || null,
      input_len: String(event.input ?? '').length,
      phonics_phoneme: ability === 'phonics' ? (event.phonicsPhoneme || null) : null,
      phonics_letters: ability === 'phonics' ? (event.phonicsLetters || null) : null,
      phonics_start: ability === 'phonics' && Number.isInteger(event.phonicsStart) ? event.phonicsStart : null,
      phonics_direction: ability === 'phonics' ? (event.phonicsDirection || null) : null,
      seconds: Math.max(0, Math.min(600, Number(event.seconds) || 0)),
      duration_ms: durationMs,
      gap_seconds: prev?.last_at ? at - Number(prev.last_at) : null,
      error_type: ok ? null : String(event.errorType || '').slice(0, 20) || null,
      bad_positions: JSON.stringify(Array.isArray(event.badPositions) ? event.badPositions.slice(0, 20) : []),
      mastery_before: masteryBefore,
      mastery_after: masteryAfter,
      client_reason: typeof event.reason === 'string' ? event.reason.slice(0, 32) : '',
      source: 'study',
    })
    reasons.push({id: event.id, kind: event.kind, ability: ability || 'exposure', reason, ok: +ok, solo: +solo, mastery: masteryAfter})
  }

  const updates = []
  for (const entryKey of touched) {
    const entry = entries.get(entryKey)
    if (!entry) continue
    const rows = entryRows.get(entryKey)
    const [entryType, id] = entryKey.split(':')
    if (entryType === 'word') {
      const legacy = legacyFields(rows, entry)
      updates.push({
        entryType,
        id,
        met: entry.met,
        last: entry.last,
        mastery: entry.mastery,
        seen: entry.seen,
        state: mirrorState(rows),
        legacy,
      })
    } else {
      updates.push({entryType, id, met: entry.met, last: entry.last, mastery: entry.mastery, seen: entry.seen})
    }
  }
  return {
    logs,
    reasons,
    updates,
    abilityRows: [...entryRows.values()].flatMap(rows => [...rows.values()]).filter(row => row.ability),
  }
}
