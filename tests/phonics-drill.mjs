import assert from 'node:assert/strict'
import { buildDrill } from '../ui/lesson/drill.ts'

const seg = (start, end, letters, phoneme) => ({
  start, end, letters, phoneme, position: start, audio: phoneme,
  accent: 'en-GB', status: 'verified', audioReady: true, phonemes: [phoneme],
})
const row = (word, segments) => ({ id: word, word, meaning: word, segments })
const hit = (word, segment) => ({ w: row(word, [segment]), s: segment })

const cat = row('cat', [seg(0, 1, 'c', 'k'), seg(1, 2, 'a', 'æ')])
const kite = row('kite', [seg(0, 1, 'k', 'k')])
const book = row('book', [seg(3, 4, 'k', 'k')])
const hits = [
  { w: cat, s: cat.segments[0] },
  { w: kite, s: kite.segments[0] },
  { w: book, s: book.segments[0] },
]
const round = buildDrill(hits)
assert.deepEqual(round.map(x => x.kind), ['示范', '听写', '听写', '找字母', '听写'])
assert.equal(round[0].w.id, 'cat')
assert.ok(round.slice(1).some(x => x.w.id !== 'cat'), '应包含同音异词')
assert.equal(round.at(-1).w.id, 'kite', '延后复测先回到同音另一词')
for (const turn of round) {
  assert.equal(new Set(turn.options).size, 4, '四个不重复选项')
  assert.ok(turn.options.includes(turn.answer), '选项包含答案')
  assert.ok(turn.options.every(x => x.toLowerCase() !== turn.answer.toLowerCase() || x === turn.answer))
}

// 换位置：同词另一个片段优先
const shiftRound = buildDrill([
  { w: cat, s: cat.segments[0] },
  { w: cat, s: cat.segments[1] },
])
assert.deepEqual(shiftRound.map(x => x.kind), ['示范', '听写', '找字母', '听写'])
assert.equal(shiftRound[1].s.start, 1, '第二句应换到同词另一位置')

// 只有一个例词：不宣称迁移，只做示范/反向/复测
const single = buildDrill([{ w: cat, s: cat.segments[0] }])
assert.deepEqual(single.map(x => x.kind), ['示范', '找字母', '听写'])
assert.ok(single.every(x => x.w.id === 'cat'))

// 错误后指定另一词复测
const retry = buildDrill([{ w: cat, s: cat.segments[0] }], { w: book, s: book.segments[0] })
assert.equal(retry.at(-1).w.id, 'book')

// 换目标音仍可运行，答案随音素变化
const ae = buildDrill([{ w: cat, s: cat.segments[1] }, { w: kite, s: kite.segments[0] }])
assert.equal(ae[0].answer, 'a')
assert.ok(ae.every(x => x.answer !== 'c' || x.s.letters === 'c'))

console.log('E07 drill order, single-example fallback, retry word and target switch passed')
