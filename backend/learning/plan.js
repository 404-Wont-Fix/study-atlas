import {ABILITY_PROFILES} from './abilities.js'

export const PLAN_CORE_ABILITIES = ABILITY_PROFILES.exam.core
export const PLAN_AUX_ABILITIES = ABILITY_PROFILES.exam.auxiliary
export const PLAN_ABILITIES = [...PLAN_CORE_ABILITIES, ...PLAN_AUX_ABILITIES]

export const PLAN_ESTIMATE = {
  meaning_en_zh: 8,
  meaning_zh_en: 10,
  context: 20,
  recall: 25,
  spelling: 15,
  dictation: 15,
  audio_word: 12,
  audio_meaning: 12,
  phonics: 10,
}
export const NEW_CARD_SECONDS = 50
export const DEFAULT_DAILY_MINUTES = 25
export const DEFAULT_DAILY_NEW = 10

export const PLAN_KIND = {
  meaning_en_zh: '英选中',
  meaning_zh_en: '中选英',
  context: '句中词义',
  recall: '独立回忆',
  spelling: '拼写',
  dictation: '听写',
  audio_word: '听音选词',
  audio_meaning: '听音选义',
  phonics: '自然拼读',
}

const BASE_PRIORITY = {
  meaning_en_zh: 1000,
  meaning_zh_en: 850,
  context: 920,
  recall: 720,
  spelling: 120,
  dictation: 90,
  audio_word: 70,
  audio_meaning: 65,
  phonics: 50,
}

const profileFor = mode => ABILITY_PROFILES[mode] || ABILITY_PROFILES.exam
const isCore = (ability, core = PLAN_CORE_ABILITIES) => core.includes(ability)
const number = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

export function planEstimate(ability) {
  return PLAN_ESTIMATE[ability] || 12
}

export function planPriority(row, now) {
  const ability = row.ability
  if (!BASE_PRIORITY[ability]) return 0
  const due = number(row.due)
  const ageDays = Math.max(0, (number(now) - due) / 86400)
  const lastAt = number(row.last_at)
  const gap = lastAt > 0 ? Math.max(0, (due - lastAt) / 86400) : 0
  const retrievability = row.retrievability === null || row.retrievability === undefined ? 0 : clamp(number(row.retrievability), 0, 1)
  const risk = row.last_review ? 1 - retrievability : 0.85
  const examWeight = clamp(number(row.exam_weight, 1) || 1, 0, 10)
  const weak = row.weak ? 1 : 0
  const lapses = Math.min(10, number(row.lapses))
  const errors = Math.min(20, number(row.errors))
  const contextReady = row.ability !== 'context' || row.context_ready !== 0
  return BASE_PRIORITY[ability]
    + examWeight * 35
    + ageDays * 18
    + risk * 45
    + weak * 30
    + lapses * 8
    + errors * 2
    + (contextReady ? 8 : -1000)
    + Math.min(12, gap) * 2
}

function candidate(row, now, coreAbilities = PLAN_CORE_ABILITIES) {
  const ability = String(row.ability || '')
  if (!PLAN_ESTIMATE[ability]) return null
  const due = number(row.due)
  if (!(due > 0)) return null
  return {
    id: String(row.id || row.word_id || ''),
    word: String(row.word || ''),
    meaning: String(row.meaning || ''),
    entryType: 'word',
    ability,
    kind: PLAN_KIND[ability] || ability,
    due,
    last_at: row.last_at ?? null,
    last_solo_at: row.last_solo_at ?? null,
    retrievability: row.retrievability ?? 0,
    stability: number(row.stability),
    difficulty: number(row.difficulty),
    lapses: number(row.lapses),
    errors: number(row.errors),
    weak: number(row.weak),
    mastery: number(row.mastery),
    exam_weight: number(row.exam_weight, 1) || 1,
    context_ready: row.context_ready,
    estimateSec: planEstimate(ability),
    ageDays: Math.max(0, (now - due) / 86400),
    priority: planPriority(row, now),
    core: isCore(ability, coreAbilities),
  }
}

export function buildDailyPlan({now, settings = {}, newWords = [], due = [], dueStats = [], newDone = 0, date = ''}) {
  const targetNew = Math.max(0, Math.min(100, Math.floor(number(settings.dailyNew, DEFAULT_DAILY_NEW))))
  const dailyMinutes = clamp(number(settings.dailyMinutes, DEFAULT_DAILY_MINUTES), 5, 180)
  const budgetSec = Math.round(dailyMinutes * 60)
  const done = Math.max(0, Math.floor(number(newDone)))
  const freshTake = Math.max(0, targetNew - done)
  const fresh = newWords.slice(0, freshTake)
  const profile = profileFor(settings.mode)
  const coreAbilities = profile.core
  const all = due.map(row => candidate(row, now, coreAbilities)).filter(Boolean)
  const duplicateKeys = new Set()
  const unique = all.filter(row => {
    const key = row.id + '|' + row.ability
    if (duplicateKeys.has(key)) return false
    duplicateKeys.add(key)
    return true
  })
  const corePool = unique.filter(row => isCore(row.ability, coreAbilities)).sort((a, b) => b.priority - a.priority || a.due - b.due)
  const auxPool = unique.filter(row => !isCore(row.ability, coreAbilities)).sort((a, b) => b.priority - a.priority || a.due - b.due)
  const items = fresh.map(row => ({
    id: String(row.id),
    word: String(row.word || ''),
    meaning: String(row.meaning || ''),
    entryType: 'word',
    bucket: 'new',
    ability: 'meaning_en_zh',
    kind: '初识',
    estimateSec: NEW_CARD_SECONDS,
    due: 0,
    mastery: number(row.mastery),
    weak: 0,
    priority: 1100,
    ageDays: 0,
    core: true,
  }))
  const selectedKeys = new Set()
  const usedCoreWords = new Set()
  const usedAuxWords = new Set()
  let usedSec = items.reduce((n, item) => n + item.estimateSec, 0)
  const add = (row, bucket, maxSec) => {
    if (row.ability === 'context' && row.context_ready === 0) return false
    if (usedSec + row.estimateSec > maxSec) return false
    const usedWords = bucket === 'core' ? usedCoreWords : bucket === 'aux' ? usedAuxWords : null
    if (usedWords?.has(row.id)) return false
    selectedKeys.add(row.id + '|' + row.ability)
    usedWords?.add(row.id)
    usedSec += row.estimateSec
    items.push({...row, bucket})
    return true
  }
  const auxReserve = auxPool.length ? Math.min(Math.max(0, budgetSec - usedSec), Math.floor(budgetSec * 0.10)) : 0
  for (const row of corePool) add(row, 'core', budgetSec - auxReserve)
  let auxUsed = 0
  const auxAllowance = Math.max(0, budgetSec - usedSec)
  for (const row of auxPool) {
    if (auxUsed + row.estimateSec > auxAllowance) continue
    const before = usedSec
    if (add(row, 'aux', budgetSec)) auxUsed += usedSec - before
  }
  const selectedCore = items.filter(item => item.bucket === 'core').length
  const selectedAux = items.filter(item => item.bucket === 'aux').length
  const stats = new Map((dueStats || []).map(item => [String(item.ability), Math.max(0, Math.floor(number(item.count)))]))
  const rawCoreDue = stats.size ? coreAbilities.reduce((n, ability) => n + (stats.get(ability) || 0), 0) : all.filter(item => isCore(item.ability, coreAbilities)).length
  const rawAuxDue = stats.size ? PLAN_ABILITIES.filter(ability => !coreAbilities.includes(ability)).reduce((n, ability) => n + (stats.get(ability) || 0), 0) : all.filter(item => !isCore(item.ability, coreAbilities)).length
  const coreDue = rawCoreDue
  const auxDue = rawAuxDue
  const deferred = unique.filter(item => !selectedKeys.has(item.id + '|' + item.ability))
  const deferredCore = deferred.filter(item => isCore(item.ability))
  const deferredAux = deferred.filter(item => !isCore(item.ability))
  const oldest = list => list.reduce((best, item) => item.ageDays > (best?.ageDays || 0) ? item : best, null)
  const coreOldest = oldest(deferredCore)
  const auxOldest = oldest(deferredAux)
  const fullDueSec = stats.size ? PLAN_ABILITIES.reduce((n, ability) => n + (stats.get(ability) || 0) * planEstimate(ability), 0) : all.reduce((n, item) => n + item.estimateSec, 0)
  const coreDueSec = stats.size ? coreAbilities.reduce((n, ability) => n + (stats.get(ability) || 0) * planEstimate(ability), 0) : all.filter(item => isCore(item.ability, coreAbilities)).reduce((n, item) => n + item.estimateSec, 0)
  const auxDueSec = stats.size ? PLAN_ABILITIES.filter(ability => !coreAbilities.includes(ability)).reduce((n, ability) => n + (stats.get(ability) || 0) * planEstimate(ability), 0) : all.filter(item => !isCore(item.ability, coreAbilities)).reduce((n, item) => n + item.estimateSec, 0)
  const shortInterval = all.filter(item => item.last_at && item.due - item.last_at < 86400).length
  const selectedWordCount = new Set(items.map(item => item.id)).size
  const counts = {
    new: items.filter(item => item.bucket === 'new').length,
    review: selectedCore + selectedAux,
    core: selectedCore,
    aux: selectedAux,
    weak: items.filter(item => item.weak).length,
    context: items.filter(item => item.ability === 'context').length,
    total: items.length,
  }
  const newSec = items.filter(item => item.bucket === 'new').reduce((n, item) => n + item.estimateSec, 0)
  const requiredSec = newSec + fullDueSec
  const overBudget = usedSec > budgetSec
  const coreBacklog = Math.max(0, coreDue - selectedCore)
  const auxBacklog = Math.max(0, auxDue - selectedAux)
  const deferredOldest = oldest(deferred)
  return {
    date,
    settings: {...settings, dailyNew: targetNew, dailyMinutes},
    items,
    counts,
    totalSec: usedSec,
    estimatedMinutes: Math.round(usedSec / 60 * 10) / 10,
    budget: {
      minutes: dailyMinutes,
      seconds: budgetSec,
      usedSeconds: usedSec,
      remainingSeconds: Math.max(0, budgetSec - usedSec),
      overBudget,
      overBySeconds: Math.max(0, usedSec - budgetSec),
      newSeconds: newSec,
      reviewSeconds: selectedCore + selectedAux ? usedSec - newSec : 0,
      requiredSeconds: requiredSec,
      requiredMinutes: Math.round(requiredSec / 60 * 10) / 10,
      insufficient: requiredSec > budgetSec,
      shortBySeconds: Math.max(0, requiredSec - budgetSec),
    },
    new: {
      target: targetNew,
      done,
      scheduled: fresh.length,
      shortfall: Math.max(0, targetNew - done - fresh.length),
    },
    due: {
      now: now,
      total: rawCoreDue + rawAuxDue,
      core: coreDue,
      aux: auxDue,
      coreScheduled: selectedCore,
      auxScheduled: selectedAux,
      coreBacklog,
      auxBacklog,
      oldestCoreDays: coreOldest ? Math.round(coreOldest.ageDays * 10) / 10 : 0,
      oldestAuxDays: auxOldest ? Math.round(auxOldest.ageDays * 10) / 10 : 0,
      oldestDeferredDays: deferredOldest ? Math.round(deferredOldest.ageDays * 10) / 10 : 0,
      fullDueSec,
      fullDueMinutes: Math.round(fullDueSec / 60 * 10) / 10,
      coreDueSec,
      auxDueSec,
      duplicateAbilities: Math.max(0, all.length - unique.length),
      repeatedWordAbilities: Math.max(0, all.length - new Set(all.map(item => item.id)).size),
      shortInterval,
      contextUnavailable: all.filter(item => item.ability === 'context' && item.context_ready === 0).length,
      selectedWordCount,
      candidateRows: all.length,
      truncated: stats.size > 0 && rawCoreDue + rawAuxDue > all.length,
    },
    deferred: deferred.slice(0, 30).map(item => ({
      id: item.id,
      word: item.word,
      ability: item.ability,
      kind: item.kind,
      due: item.due,
      ageDays: Math.round(item.ageDays * 10) / 10,
      priority: Math.round(item.priority),
      core: item.core,
    })),
  }
}
