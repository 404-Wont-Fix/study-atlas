import {storyTask,storyInput} from './story.js'
const MAX_WORD = 48
const MAX_MEANING = 160
const MAX_TEXT = 700

const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max
const word = value => typeof value === 'string' && /^[A-Za-z][A-Za-z' -]{0,47}$/.test(value.trim())
const object = value => value && typeof value === 'object' && !Array.isArray(value)

function inputError(message) {
  const error = new Error(message)
  error.code = 'AI_INPUT'
  error.status = 400
  return error
}

function resultError(message) {
  const error = new Error(message)
  error.code = 'AI_INVALID_OUTPUT'
  error.status = 502
  return error
}

function cleanInput(task, input) {
  if(task==='story' && object(input))return storyInput(input)
  if (!object(input)) throw inputError('AI 输入格式有误')
  if (task === 'example' || task === 'context') {
    if (!word(input.word) || !text(input.meaning, MAX_MEANING)) throw inputError('请提供单词和释义')
    return {word: input.word.trim(), meaning: input.meaning.trim()}
  }
  if (task === 'translation') {
    if (!text(input.text, MAX_TEXT)) throw inputError('请提供待翻译文本')
    return {text: input.text.trim()}
  }
  if (task === 'hint') {
    if (!word(input.word) || !text(input.meaning, MAX_MEANING)) throw inputError('请提供单词和释义')
    return {word: input.word.trim(), meaning: input.meaning.trim()}
  }
  if (task === 'report') {
    if (!text(input.title, 80) || !Array.isArray(input.facts) || input.facts.length > 12 || input.facts.some(x => !text(String(x), 160))) throw inputError('请提供报告标题和简短事实')
    return {title: input.title.trim(), facts: input.facts.map(x => String(x).trim()).slice(0, 12)}
  }
  throw inputError('不支持此 AI 任务')
}

function sentenceResult(input, value) {
  if (!object(value) || !text(value.sentence, 240) || !text(value.translation, 240)) throw resultError('输出缺少例句或翻译')
  if (!(' '+value.sentence.toLowerCase().replace(/[^a-z'-]+/g,' ')+' ').includes(' '+input.word.toLowerCase()+' ')) throw resultError('例句未包含目标词')
  return {sentence: value.sentence.trim(), translation: value.translation.trim()}
}

export const TASKS = {
  story:storyTask,
  example: {
    version: 'example-v2',
    maxOutputTokens: 320,
    system: 'You write one short, natural English example sentence and a concise Simplified Chinese translation for a learner. Include the exact target word as a separate word. For beginners use 3 to 10 simple words. Return exactly one JSON object {"sentence":"...","translation":"..."} without commentary or markdown. Never judge the learner, never invent mastery, scores, or SQL.',
    user: input => JSON.stringify(input),
    validate: (input, value) => sentenceResult(input, value),
  },
  context: {
    version: 'context-v1',
    maxOutputTokens: 320,
    system: 'You write one short, natural English context sentence that contains the target word and a concise Simplified Chinese translation. Include the exact target word as a separate word. For beginners use 3 to 10 simple words. Return exactly one JSON object {"sentence":"...","translation":"..."} without commentary or markdown. This is content only: do not grade or change learning state.',
    user: input => JSON.stringify(input),
    validate: (input, value) => sentenceResult(input, value),
  },
  translation: {
    version: 'translation-v1',
    maxOutputTokens: 320,
    system: 'Translate the supplied English text into natural Simplified Chinese. Preserve meaning and do not add commentary. Return only JSON with translation.',
    user: input => JSON.stringify(input),
    validate: (input, value) => {
      if (!object(value) || !text(value.translation, 600)) throw resultError('输出缺少翻译')
      return {translation: value.translation.trim()}
    },
  },
  hint: {
    version: 'hint-v1',
    maxOutputTokens: 180,
    system: 'Give one short, safe memory hint in Simplified Chinese for the supplied English word. Do not reveal the full answer unless the input already contains it. Return only JSON with hint.',
    user: input => JSON.stringify(input),
    validate: (input, value) => {
      if (!object(value) || !text(value.hint, 180)) throw resultError('输出缺少提示')
      return {hint: value.hint.trim()}
    },
  },
  report: {
    version: 'report-v1',
    maxOutputTokens: 420,
    system: 'Summarize only the supplied learning facts in Simplified Chinese. Do not invent facts, scores, retention, or mastery. Return only JSON with summary and up to three actions.',
    user: input => JSON.stringify(input),
    validate: (input, value) => {
      if (!object(value) || !text(value.summary, 500) || !Array.isArray(value.actions) || value.actions.length > 3 || value.actions.some(x => !text(String(x), 160))) throw resultError('报告输出格式有误')
      return {summary: value.summary.trim(), actions: value.actions.map(x => String(x).trim())}
    },
  },
}

export function cleanTaskInput(task, input) {
  return cleanInput(task, input)
}

export function buildMessages(task, input, config) {
  const definition = TASKS[task]
  if (!definition) throw inputError('不支持此 AI 任务')
  const clean = cleanInput(task, input)
  return {
    messages: [
      {role: 'system', content: definition.system},
      {role: 'user', content: definition.user(clean)},
    ],
    max_tokens: Math.min(Number(config.maxOutputTokens) || definition.maxOutputTokens, definition.maxOutputTokens),
    temperature: 0.2,
  }
}

export function validateTaskResult(task, input, value) {
  const definition = TASKS[task]
  if (!definition) throw inputError('不支持此 AI 任务')
  return definition.validate(cleanInput(task, input), value)
}
