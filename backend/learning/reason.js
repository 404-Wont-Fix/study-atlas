export const REASONS = [
  'independent_correct',
  'first_exposure',
  'same_round',
  'too_soon',
  'retry',
  'corrected',
  'guessed',
  'hinted',
  'incorrect',
  'skipped',
  'legacy_unknown',
]

export function soloReason({firstLook, fresh, skip, retry, guess, help, ok, study, prev, at, round}) {
  if (firstLook || fresh) return 'first_exposure'
  if (skip) return 'skipped'
  if (retry) return ok ? 'corrected' : 'retry'
  if (guess) return 'guessed'
  if (help) return 'hinted'
  if (!ok) return 'incorrect'
  if (prev && prev.last_round === round) return 'same_round'
  if (study) return 'first_exposure'
  if (Number(prev?.last_at) > 0 && at - Number(prev.last_at) < 90) return 'too_soon'
  return 'independent_correct'
}

export const REASON_LABELS = {
  independent_correct: '独立正确',
  first_exposure: '初识练习',
  same_round: '同轮练习',
  too_soon: '间隔太短',
  retry: '订正',
  corrected: '已订正',
  guessed: '猜的',
  hinted: '提示后完成',
  incorrect: '答错',
  skipped: '已搁置',
  legacy_unknown: '旧记录',
}
