import {DefaultScheduler, Rating} from 'ts-fsrs'

const schedulers = new Map()

export const ABILITY_RETENTION = {
  meaning_en_zh: 0.9,
  meaning_zh_en: 0.9,
  context: 0.9,
  spelling: 0.85,
  recall: 0.9,
  dictation: 0.85,
  audio_word: 0.85,
  audio_meaning: 0.85,
  phonics: 0.8,
}

export function retentionFor(ability, fallback = 0.9) {
  const value = Number(ABILITY_RETENTION[ability] ?? fallback)
  return value >= 0.7 && value <= 0.99 ? value : 0.9
}

export function schedulerFor(retention = 0.9) {
  const key = Math.round(retention * 100) / 100
  let scheduler = schedulers.get(key)
  if (!scheduler) {
    scheduler = DefaultScheduler({
      version: 'FSRS-6',
      desiredRetention: key,
      learningSteps: ['1m', '10m'],
      relearningSteps: ['10m'],
      enableFuzz: false,
      maximumInterval: 180,
    })
    schedulers.set(key, scheduler)
  }
  return scheduler
}

const stateName = state => ['new', 'learning', 'review', 'learning'][state] || 'new'

export function cardFromRow(row, cardKey) {
  return {
    cardId: cardKey,
    stability: Number(row.stability) || 0,
    difficulty: Number(row.difficulty) || 0,
    state: Number(row.fsrs_state) || 0,
    scheduleStatus: stateName(Number(row.fsrs_state) || 0),
    dueAt: new Date((Number(row.due) || Math.floor(Date.now() / 1000)) * 1000),
    lastReviewAt: Number(row.last_review) > 0 ? new Date(Number(row.last_review) * 1000) : null,
    reps: Number(row.reps) || 0,
    lapses: Number(row.lapses) || 0,
    scheduledDays: Number(row.scheduled_days) || 0,
    learningStep: Number(row.learning_steps) || 0,
  }
}

export function fieldsFromCard(card) {
  const due = Math.floor(new Date(card.dueAt).getTime() / 1000)
  const lastReview = card.lastReviewAt ? Math.floor(new Date(card.lastReviewAt).getTime() / 1000) : null
  return {
    due,
    stability: Number(card.stability) || 0,
    difficulty: Number(card.difficulty) || 0,
    fsrs_state: Number(card.state) || 0,
    reps: Number(card.reps) || 0,
    lapses: Number(card.lapses) || 0,
    scheduled_days: Number(card.scheduledDays) || 0,
    learning_steps: Number(card.learningStep) || 0,
    last_review: lastReview,
  }
}

export async function newAbilityCard(ability, now, cardKey) {
  const scheduler = await schedulerFor(retentionFor(ability))
  const card = scheduler.newCard({now: new Date(now * 1000)})
  const fields = fieldsFromCard(card)
  return {...fields, due: now + 600, last_review: null}
}

export function ratingFor({ok, solo, help, guess, durationMs, reps}) {
  if (!ok) return Rating.Again
  if (help || guess) return Rating.Hard
  if (solo && Number(reps) >= 2 && Number(durationMs) > 0 && Number(durationMs) <= 9000) return Rating.Easy
  return Rating.Good
}

export async function reviewAbility(ability, row, {at, ok, solo, help, guess, durationMs, desiredRetention=0.9, cardKey}) {
  const scheduler = await schedulerFor(Math.max(0.7,Math.min(0.99, retentionFor(ability)+Number(desiredRetention)-0.9)))
  const card = cardFromRow(row, cardKey)
  const now = new Date(at * 1000)
  const elapsed = card.lastReviewAt ? scheduler.chrono.difference(card.lastReviewAt, now) : 0
  const retrievability = card.lastReviewAt ? scheduler.model.forgettingCurve(card, elapsed) : 0
  const result = scheduler.review({card, grade: ratingFor({ok, solo, help, guess, durationMs, reps: row.reps}), now})
  return {...fieldsFromCard(result.card), retrievability: Number(retrievability) || 0}
}
