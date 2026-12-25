export const ABILITIES = [
  {code: 'meaning_en_zh', label: '英选中', weight: 30, legacyKey: '词义认读', legacyKind: '词义认读', core: true},
  {code: 'meaning_zh_en', label: '中选英', weight: 15, legacyKey: '中选英', legacyKind: '词义认读', core: true},
  {code: 'context', label: '句中词义', weight: 25, legacyKey: '语境', legacyKind: '词义认读', core: true},
  {code: 'audio_meaning', label: '听音选义', weight: 5, legacyKey: '听音选义', legacyKind: '听音选义', core: false},
  {code: 'audio_word', label: '听音选词', weight: 5, legacyKey: '听音选词', legacyKind: '听音选词', core: false},
  {code: 'spelling', label: '字母补全', weight: 10, legacyKey: '拼写', legacyKind: '拼写', core: false},
  {code: 'recall', label: '独立回忆', weight: 5, legacyKey: '独立回忆', legacyKind: '独立回忆', core: false},
  {code: 'dictation', label: '听写', weight: 5, legacyKey: '听写', legacyKind: '听写', core: false},
  {code: 'phonics', label: '自然拼读', weight: 0, legacyKey: '自然拼读', legacyKind: '自然拼读', core: false},
]

export const ABILITY_BY_CODE = Object.fromEntries(ABILITIES.map(a => [a.code, a]))
export const ABILITY_BY_LABEL = Object.fromEntries(ABILITIES.map(a => [a.label, a]))
export const CORE_ABILITIES = ABILITIES.filter(a => a.core).map(a => a.code)

export const ABILITY_PROFILES = {
  exam: {
    core: ['meaning_en_zh', 'meaning_zh_en', 'context'],
    auxiliary: ['recall', 'spelling', 'dictation', 'audio_word', 'audio_meaning', 'phonics'],
  },
  full: {
    core: ['meaning_en_zh', 'meaning_zh_en', 'context', 'spelling', 'recall'],
    auxiliary: ['dictation', 'audio_word', 'audio_meaning', 'phonics'],
  },
}
export const ABILITY_CODES = ABILITIES.map(a => a.code)

const LEGACY_KIND_TO_CODE = {
  拼写: 'spelling',
  独立回忆: 'recall',
  听音选词: 'audio_word',
  听音选义: 'audio_meaning',
  听写: 'dictation',
  自然拼读: 'phonics',
}

export function abilityForEvent(event) {
  const kind = event.kind
  if (kind === '初识') return null
  if (event.ability && ABILITY_BY_CODE[event.ability]) return event.ability
  if (kind === '词义认读') return event.reverse ? 'meaning_zh_en' : 'meaning_en_zh'
  if (kind === '英选中') return 'meaning_en_zh'
  if (kind === '中选英') return 'meaning_zh_en'
  if (kind === '句中词义' || kind === '语境') return 'context'
  return LEGACY_KIND_TO_CODE[kind] || null
}

export function legacyKindFor(ability, reverse = false) {
  const meta = ABILITY_BY_CODE[ability]
  if (!meta) return '词义认读'
  if (ability === 'meaning_zh_en') return '词义认读'
  if (ability === 'meaning_en_zh') return '词义认读'
  return meta.legacyKind
}

export function displayKind(ability, reverse = false) {
  if (ability === 'meaning_en_zh') return '词义认读'
  if (ability === 'meaning_zh_en') return '词义认读'
  if (ability === 'context') return '句中词义'
  return ABILITY_BY_CODE[ability]?.legacyKey || '词义认读'
}

export function isCoreAbility(ability) {
  return CORE_ABILITIES.includes(ability)
}

export function abilityLabel(ability) {
  return ABILITY_BY_CODE[ability]?.label || ability
}
