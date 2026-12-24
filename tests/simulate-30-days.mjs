import {reviewAbility} from '../backend/learning/scheduler.js'

const DAY = 86400
const BASE = 0
const ESTIMATE = {meaning_en_zh: 8, spelling: 15, context: 20}

const cards = []
const words = []
let serial = 0

function addWord(day, index) {
  const word = {id: 'w' + (++serial), day, cards: {}}
  const abilities = ['meaning_en_zh']
  if (index < 5) abilities.push('spelling')
  if (index < 3) abilities.push('context')
  for (const ability of abilities) {
    const row = {
      ability,
      form: '',
      n: 0,
      good: 0,
      errors: 0,
      solo: 0,
      streak: 0,
      best_streak: 0,
      weak: 0,
      lapses: 0,
      due: (day + 1) * DAY + 9 * 3600,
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
    }
    word.cards[ability] = row
    cards.push({word, ability, row})
  }
  words.push(word)
}

function nextDay(day) {
  return (day + 1) * DAY + 9 * 3600
}

async function processSession(day, cutoff, limit) {
  const due = cards.filter(x => x.row.due > 0 && x.row.due <= cutoff).sort((a, b) => a.row.due - b.row.due)
  const work = due.slice(0, limit)
  let correct = 0
  let seconds = 0
  for (const item of work) {
    const row = item.row
    const ok = Math.random() < 0.85
    const at = Math.max(day * DAY + 8 * 3600, Math.min(cutoff, row.due || cutoff))
    const reviewed = await reviewAbility(item.ability, row, {
      at,
      ok,
      solo: ok,
      help: false,
      guess: false,
      durationMs: 3000,
      cardKey: item.word.id + ':' + item.ability,
    })
    const soloDay = ok ? String(day) : row.last_solo_day
    const soloDays = ok && row.last_solo_day !== String(day) ? row.solo_days + 1 : row.solo_days
    Object.assign(row, reviewed, {
      n: row.n + 1,
      good: row.good + Number(ok),
      errors: row.errors + Number(!ok),
      solo: row.solo + Number(ok),
      streak: ok ? row.streak + 1 : 0,
      best_streak: Math.max(row.best_streak, ok ? row.streak + 1 : 0),
      weak: ok ? 0 : 1,
      solo_days: soloDays,
      last_solo_day: soloDay,
    })
    if (!ok) row.due = Math.max(row.due, nextDay(day))
    if (ok && row.solo_days < 2) row.due = Math.min(row.due, nextDay(day))
    if (ok) correct++
    seconds += ESTIMATE[item.ability] || 12
  }
  return {due: due.length, reviewed: work.length, remaining: Math.max(0, due.length - work.length), correct, seconds}
}

const report = []
for (let day = 0; day < 30; day++) {
  for (let i = 0; i < 10; i++) addWord(day, i)
  const morning = await processSession(day, day * DAY + 12 * 3600, 45)
  const evening = await processSession(day, day * DAY + 22 * 3600, 45)
  const reviewed = morning.reviewed + evening.reviewed
  const totalSec = 10 * 50 + morning.seconds + evening.seconds
  report.push({
    day: day + 1,
    newWords: 10,
    due: morning.due,
    reviewed,
    correct: morning.correct + evening.correct,
    remaining: evening.remaining,
    totalSec,
    minutes: Math.round(totalSec / 60),
  })
}

const maxDue = Math.max(...report.map(x => x.due))
const maxMinutes = Math.max(...report.map(x => x.minutes))
const avgMinutes = Math.round(report.reduce((n, x) => n + x.minutes, 0) / report.length)
const maxBacklog = Math.max(...report.map(x => x.remaining))
const finalBacklog = report.at(-1).remaining

console.log('30-day simulation (10 new words/day, 5 spelling/day, 3 context/day, 85% correct)')
for (const x of report.filter(x => [1, 5, 10, 15, 20, 25, 30].includes(x.day))) {
  console.log(`day ${String(x.day).padStart(2)}  due ${String(x.due).padStart(2)}  reviewed ${String(x.reviewed).padStart(2)}  left ${String(x.remaining).padStart(2)}  ~${x.minutes} min`)
}
console.log({maxDue, maxMinutes, avgMinutes, maxBacklog, finalBacklog, words: words.length, cards: cards.length})

if (maxDue > 95) throw new Error('daily due load too high: ' + maxDue)
if (maxMinutes > 30) throw new Error('daily time estimate too high: ' + maxMinutes)
if (maxBacklog > 5) throw new Error('review backlog too high: ' + maxBacklog)
if (finalBacklog > 10) throw new Error('final backlog too high: ' + finalBacklog)
if (avgMinutes > 25) throw new Error('average time too high: ' + avgMinutes)
console.log('30-day learning burden checks passed')
