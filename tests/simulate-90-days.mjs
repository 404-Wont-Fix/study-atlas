import {reviewAbility, schedulerFor, retentionFor, cardFromRow} from '../backend/learning/scheduler.js'
import {computeMastery} from '../backend/learning/mastery.js'
import {buildDailyPlan, PLAN_CORE_ABILITIES} from '../backend/learning/plan.js'

const DAY = 86400
const HOUR = 3600
const DAYS = 90
const NEW_PER_DAY = 10
const MINUTES = 25
const ESTIMATE = {meaning_en_zh: 8, meaning_zh_en: 10, spelling: 15, context: 20}
const NEW_CARD_SECONDS = 50
const RATES = [0.60, 0.75, 0.85, 0.90]
const REPORT_DAYS = [1, 15, 30, 35, 43, 45, 60, 75, 90]
const FULL = process.argv.includes('--full')

function seeded(seed) {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 4294967296
  }
}

function dayOf(at) {
  return new Date((at + 8 * HOUR) * 1000).toISOString().slice(0, 10)
}

function addWord(words, day, index, serial) {
  const word = {id: 'w' + serial, word: 'simword' + serial, meaning: '词' + serial, day, met: 1, cards: {}}
  const abilities = ['meaning_en_zh','meaning_zh_en']
  if (index < 5) abilities.push('spelling')
  if (index < 3) abilities.push('context')
  for (const ability of abilities) {
    word.cards[ability] = {
      word_id: word.id,
      ability,
      form: '',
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
      errors: 0,
      due: (day + 1) * DAY + 9 * HOUR,
      difficulty: 0,
      stability: 0,
      retrievability: 0,
      fsrs_state: 0,
      reps: 0,
      scheduled_days: 0,
      learning_steps: 0,
      last_review: null,
      solo_days: 0,
      last_solo_day: null,
      context_solos: 0,
      solo_contexts: '[]',
      exam_weight: 1,
      context_ready: 1,
    }
  }
  words.push(word)
  return word
}

function allCards(words) {
  const out = []
  for (const word of words) {
    for (const [ability, row] of Object.entries(word.cards)) out.push({word, ability, row})
  }
  return out
}

function planDueRows(words, cutoff) {
  return allCards(words)
    .filter(x => Number(x.row.due) > 0 && Number(x.row.due) <= cutoff)
    .map(({word, ability, row}) => ({...row, id: word.id, word: word.word, meaning: word.meaning, mastery: 0, exam_weight: 1, context_ready: ability === 'context' ? 1 : row.context_ready}))
}

function updateRow(row, reviewed, ok, at, day) {
  const beforeStreak = Number(row.streak) || 0
  const solo = ok && (!row.last_at || at - Number(row.last_at) >= 90)
  const soloDay = solo ? dayOf(at) : row.last_solo_day
  const soloDays = solo && soloDay !== row.last_solo_day ? Number(row.solo_days || 0) + 1 : Number(row.solo_days || 0)
  const contextIds = (() => {
    try {
      return JSON.parse(row.solo_contexts || '[]')
    } catch {
      return []
    }
  })()
  let contextSolos = Number(row.context_solos) || 0
  if (row.ability === 'context' && solo) {
    const contextId = 'ctx:' + row.word_id + ':' + contextSolos
    if (!contextIds.includes(contextId)) contextIds.push(contextId)
    contextSolos++
  }
  Object.assign(row, reviewed, {
    n: Number(row.n) + 1,
    good: Number(row.good) + Number(ok),
    errors: Number(row.errors) + Number(!ok),
    first_result: row.first_result === null ? Number(ok) : row.first_result,
    solo: Number(row.solo) + Number(solo),
    streak: solo ? beforeStreak + 1 : 0,
    best_streak: Math.max(Number(row.best_streak) || 0, solo ? beforeStreak + 1 : beforeStreak),
    weak: ok ? 0 : 1,
    last_at: at,
    last_solo_at: solo ? at : row.last_solo_at,
    last_round: 'sim:' + day,
    solo_days: soloDays,
    last_solo_day: solo ? soloDay : row.last_solo_day,
    context_solos: contextSolos,
    solo_contexts: JSON.stringify(contextIds),
  })
}

async function runDay(words, newWords, day, accuracy, random) {
  const now = day * DAY + 9 * HOUR
  const due = planDueRows(words, now)
  const plan = buildDailyPlan({
    now,
    settings: {dailyNew: NEW_PER_DAY, dailyMinutes: MINUTES, desiredRetention: 0.9},
    newWords: newWords.map(word => ({id: word.id, word: word.word, meaning: word.meaning, mastery: 0})),
    due,
    newDone: 0,
    date: dayOf(now),
  })
  const byKey = new Map(allCards(words).map(x => [x.word.id + '|' + x.ability, x]))
  let reviewed = 0
  let correct = 0
  for (const item of plan.items) {
    if (item.bucket === 'new') continue
    const found = byKey.get(item.id + '|' + item.ability)
    if (!found) throw new Error('scheduled row missing: ' + item.id + '|' + item.ability)
    const ok = random() < accuracy
    const at = Math.max(now, Math.min(now + 12 * HOUR, Number(found.row.due) || now))
    const solo = ok && (!found.row.last_at || at - Number(found.row.last_at) >= 90)
    const reviewedCard = await reviewAbility(item.ability, found.row, {
      at,
      ok,
      solo,
      help: false,
      guess: false,
      durationMs: 3000,
      cardKey: item.id + '|' + item.ability,
    })
    updateRow(found.row, reviewedCard, ok, at, day)
    reviewed++
    if (ok) correct++
  }
  return {
    plan,
    dueAtStart: due.length,
    coreDue: plan.due.core,
    auxDue: plan.due.aux,
    reviewed,
    correct,
    actualSec: plan.totalSec,
    coreBacklog: plan.due.coreBacklog,
    auxBacklog: plan.due.auxBacklog,
    deferredDays: plan.due.oldestDeferredDays,
    oldestCore: plan.due.oldestCoreDays,
    oldestAux: plan.due.oldestAuxDays,
    repeatedWords: plan.due.repeatedWordAbilities,
    shortInterval: plan.due.shortInterval,
    selectedAux: plan.counts.aux,
    selectedCore: plan.counts.core,
  }
}

async function expectedRetention(words) {
  const end = DAYS * DAY + 22 * HOUR
  let total = 0
  let count = 0
  let totalCards = 0
  let atTarget = 0
  let coreTotal = 0
  let coreCount = 0
  let auxTotal = 0
  let auxCount = 0
  for (const {word, ability, row} of allCards(words)) {
    totalCards++
    if (!row.last_review) continue
    const scheduler = await schedulerFor(retentionFor(ability))
    const card = cardFromRow(row, word.id + '|' + ability)
    const elapsed = scheduler.chrono.difference(card.lastReviewAt, new Date(end * 1000))
    const r = Number(scheduler.model.forgettingCurve(card, elapsed)) || 0
    total += r
    count++
    if (r >= 0.9) atTarget++
    if (PLAN_CORE_ABILITIES.includes(ability)) {
      coreTotal += r
      coreCount++
    } else {
      auxTotal += r
      auxCount++
    }
  }
  return {
    mean: count ? Math.round((total / count) * 1000) / 1000 : 0,
    allMean: totalCards ? Math.round((total / totalCards) * 1000) / 1000 : 0,
    atTarget: count ? Math.round((atTarget / count) * 1000) / 1000 : 0,
    reviewed: count,
    totalCards,
    coverage: totalCards ? Math.round((count / totalCards) * 1000) / 1000 : 0,
    coreMean: coreCount ? Math.round((coreTotal / coreCount) * 1000) / 1000 : 0,
    auxMean: auxCount ? Math.round((auxTotal / auxCount) * 1000) / 1000 : 0,
  }
}

async function simulate(accuracy, seed) {
  const started = Date.now()
  const random = seeded(seed)
  const words = []
  const daily = []
  let serial = 0
  for (let day = 0; day < DAYS; day++) {
    if(process.argv.includes("--gap") && day>=35 && day<42)continue
    const newWords = []
    for (let i = 0; i < NEW_PER_DAY; i++) newWords.push(addWord(words, day, i, ++serial))
    const result = await runDay(words, newWords, day, accuracy, random)
    daily.push({day: day + 1, ...result, newCount: result.plan.new.scheduled})
  }
  const mastery = [0, 0, 0, 0, 0, 0]
  for (const word of words) {
    const level = computeMastery({abilities: word.cards, met: !!word.met})
    mastery[Math.max(0, Math.min(5, level))]++
  }
  const retention = await expectedRetention(words)
  const avg = key => Math.round((daily.reduce((n, x) => n + x[key], 0) / daily.length) * 10) / 10
  const max = key => Math.max(...daily.map(x => x[key]))
  return {
    accuracy,
    seed,
    elapsedMs: Date.now() - started,
    words: words.length,
    avgActualMinutes: avg('actualSec') / 60,
    maxActualMinutes: max('actualSec') / 60,
    avgFullDueMinutes: Math.round((daily.reduce((n, x) => n + x.plan.due.fullDueMinutes, 0) / daily.length) * 10) / 10,
    maxFullDueMinutes: Math.max(...daily.map(x => x.plan.due.fullDueMinutes)),
    avgNew: avg('newCount'),
    minNew: Math.min(...daily.map(x => x.newCount)),
    avgCoreBacklog: avg('coreBacklog'),
    maxCoreBacklog: max('coreBacklog'),
    avgAuxBacklog: avg('auxBacklog'),
    maxAuxBacklog: max('auxBacklog'),
    avgOldestDeferred: avg('deferredDays'),
    maxOldestDeferred: max('deferredDays'),
    avgOldestCore: avg('oldestCore'),
    maxOldestCore: max('oldestCore'),
    avgOldestAux: avg('oldestAux'),
    maxOldestAux: max('oldestAux'),
    avgDue: avg('dueAtStart'),
    avgCoreDue: avg('coreDue'),
    avgAuxDue: avg('auxDue'),
    avgSelectedCore: avg('selectedCore'),
    avgSelectedAux: avg('selectedAux'),
    maxDue: max('dueAtStart'),
    avgRepeatedWords: avg('repeatedWords'),
    avgShortInterval: avg('shortInterval'),
    avgSelectedAuxShare: Math.round((daily.reduce((n, x) => n + (x.selectedAux + x.selectedCore ? x.selectedAux / (x.selectedAux + x.selectedCore) : 0), 0) / daily.length) * 1000) / 1000,
    overBudgetDays: daily.filter(x => x.plan.budget.overBudget).length,
    mastery,
    retention,
    daily,
  }
}

console.log('90-day budgeted scheduler simulation: 10 new words/day, 25-minute budget, 5 spelling + 3 context per cohort')
console.log('Time model: new card 50s; 英选中 8s, 中选英 10s, spelling 15s, context 20s; core is prioritized and one task per word/day.')
for (const accuracy of RATES) {
  const result = await simulate(accuracy, 20261225 + Math.round(accuracy * 1000))
  console.log("Active days", result.daily.length, "budget exceeded",result.daily.filter(d=>d.actualSec>1500).length, "new scheduled",result.daily.reduce((s,d)=>s+d.newCount,0))
  console.log('')
  console.log('Accuracy ' + Math.round(accuracy * 100) + '%  (' + result.elapsedMs + ' ms, ' + result.words + ' words)')
  for (const row of result.daily.filter(x => FULL || REPORT_DAYS.includes(x.day))) {
    console.log(`  day ${String(row.day).padStart(2)}  new ${row.newCount}  actual ${String(Math.round(row.actualSec / 6) / 10).padStart(4)} min  full ${String(row.plan.due.fullDueMinutes).padStart(5)} min  due ${String(row.dueAtStart).padStart(3)}  core backlog ${String(row.coreBacklog).padStart(3)}  aux backlog ${String(row.auxBacklog).padStart(3)}  oldest ${String(row.deferredDays).padStart(4)}d`)
  }
  console.log('  actual avg/max ' + result.avgActualMinutes + ' / ' + result.maxActualMinutes + ' min; full due avg/max ' + result.avgFullDueMinutes + ' / ' + result.maxFullDueMinutes + ' min; new avg/min ' + result.avgNew + ' / ' + result.minNew)
  console.log('  due avg/max ' + result.avgDue + ' / ' + result.maxDue + '; core due/scheduled ' + result.avgCoreDue + '/' + result.avgSelectedCore + '; aux due/scheduled ' + result.avgAuxDue + '/' + result.avgSelectedAux + '; core backlog avg/max ' + result.avgCoreBacklog + ' / ' + result.maxCoreBacklog + '; aux backlog avg/max ' + result.avgAuxBacklog + ' / ' + result.maxAuxBacklog)
  console.log('  oldest deferral all/core/aux avg ' + result.avgOldestDeferred + '/' + result.avgOldestCore + '/' + result.avgOldestAux + ' d; max ' + result.maxOldestDeferred + '/' + result.maxOldestCore + '/' + result.maxOldestAux + ' d')
  console.log('  L0–L5: ' + result.mastery.join(' / ') + '; expected retention reviewed/all mean ' + result.retention.mean + '/' + result.retention.allMean + ' (coverage ' + result.retention.coverage + ', target share ' + result.retention.atTarget + ', reviewed ' + result.retention.reviewed + '/' + result.retention.totalCards + ', core ' + result.retention.coreMean + ', aux ' + result.retention.auxMean + ')')
  console.log('  causes: repeated-word ability due/day ' + result.avgRepeatedWords + '; short <24h due/day ' + result.avgShortInterval + '; selected aux share ' + result.avgSelectedAuxShare + '; over-budget days ' + result.overBudgetDays)
}
