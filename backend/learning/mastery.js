import {ABILITY_BY_CODE} from './abilities.js'

const rowOf = (abilities, code) => {
  if (!abilities) return null
  if (Array.isArray(abilities)) return abilities.find(a => a.ability === code) || null
  return abilities[code] || null
}

export function abilityMastered(row) {
  if (!row) return false
  return Number(row.streak) >= 2 && Number(row.reps) >= 2
}

export function computeMastery({abilities, met, contextIds = []}) {
  const meaning = rowOf(abilities, 'meaning_en_zh')
  const context = rowOf(abilities, 'context')
  const recall = rowOf(abilities, 'recall')
  const spelling = rowOf(abilities, 'spelling')
  const dictation = rowOf(abilities, 'dictation')
  const any = Object.values(abilities || {}).some(row => row && Number(row.n) > 0)
  if (!met && !any) return 0
  if (!meaning || Number(meaning.solo) < 1) return 1
  const l3 = Number(meaning.streak) >= 2 && Number(meaning.solo_days) >= 2
  const reverse=rowOf(abilities,'meaning_zh_en')
  if (!l3 || !(Number(reverse?.streak)>=2 && Number(reverse?.solo_days)>=2)) return 2
  const contextSolo = Number(context?.solo) || 0
  let ids=context?.solo_contexts??contextIds
  if(typeof ids==='string'){try{ids=JSON.parse(ids)}catch{ids=[]}}
  const contextDistinct=new Set((Array.isArray(ids)?ids:[]).filter(id=>typeof id==='string'&&id&&!id.startsWith('ex:'))).size
  if (contextSolo < 2 || contextDistinct < 2) return 3
  const l5 = Number(recall?.streak) >= 2 && Number(recall?.solo_days) >= 2 && (Number(spelling?.streak) >= 2 || Number(dictation?.streak) >= 2)
  return l5 ? 5 : 4
}

export const MASTERY_LABELS = ['未学习', '已接触', '初步认识', '双向稳定识别', '考试语境掌握', '主动运用强化']

export function masteryLabel(level) {
  return MASTERY_LABELS[Math.max(0, Math.min(5, Number(level) || 0))]
}

export function nextMasteryHint(level) {
  const n = Number(level) || 0
  if (n === 0) return '先完成初识发牌'
  if (n === 1) return '无提示识别一次词义'
  if (n === 2) return '英选中、中选英均需跨日独立连续答对至少两次'
  if (n === 3) return '在不同例句中独立理解目标词 2 次'
  if (n === 4) return '完成稳定主动回忆与拼写'
  return '保持复习，防止遗忘'
}

export const ABILITY_LEVEL_LABELS = {
  meaning_en_zh: '英选中',
  meaning_zh_en: '中选英',
  context: '句中词义',
  audio_meaning: '听音选义',
  audio_word: '听音选词',
  spelling: '字母补全',
  recall: '独立回忆',
  dictation: '听写',
  phonics: '自然拼读',
}

export function describeAbility(row) {
  if (!row) return '未测试'
  if (abilityMastered(row)) return '阶段通过'
  if (Number(row.n) > 0) return `连对 ${row.streak} / ${ABILITY_BY_CODE[row.ability]?.weight || 0}`
  return '未测试'
}
