import assert from 'node:assert/strict'
import {
  gapTarget,
  gapChoices,
  soundChoices,
  phonicPlaylist,
  phonicTarget,
  course,
} from '../ui/lesson/course.ts'

const seg = (start, end, letters, phoneme, extra = {}) => ({
  start, end, letters, phoneme, position: start, audio: phoneme, accent: 'en-GB',
  status: 'verified', audioReady: true, phonemes: [phoneme], ...extra,
})
const word = (word, segments) => ({
  id: word, word, meaning: word, rev: 1, tries: 0, seen: 1,
  phonics: { segments, status: 'verified' },
})
const ship = word('ship', [seg(0, 2, 'sh', 'ʃ'), seg(2, 3, 'i', 'ɪ'), seg(3, 4, 'p', 'p')])
const book = word('book', [seg(0, 1, 'b', 'b'), seg(1, 3, 'oo', 'ʊ'), seg(3, 4, 'k', 'k')])
const cat = word('cat', [seg(0, 1, 'c', 'k'), seg(1, 2, 'a', 'æ'), seg(2, 3, 't', 't')])
const words = [ship, book, cat]

// E05：ship 挖 sh，book 只挖末尾 k；候选按片段
assert.equal(gapTarget(ship), 0)
assert.equal(ship.phonics.segments[gapTarget(ship)].letters, 'sh')
assert.equal(gapTarget(book), 2)
assert.equal(book.phonics.segments[gapTarget(book)].letters, 'k')
const shipPool = gapChoices(ship, words)
assert.ok(!shipPool.includes('sh'), '候选不重复正确答案')
assert.ok(shipPool.includes('ch') && shipPool.includes('th'))
const bookPool = gapChoices(book, words)
assert.ok(!bookPool.includes('k'))
assert.ok(bookPool.includes('b') && bookPool.includes('p'))

// E06：音标候选来自本组并补易混项，不含答案
const sounds = soundChoices('k', words)
assert.ok(!sounds.includes('k'))
for (const x of ['s', 'g', 't']) assert.ok(sounds.includes(x), '缺易混项 ' + x)
assert.ok(sounds.includes('æ') && sounds.includes('ʃ'), '包含本组其他音素')
assert.equal(phonicTarget(cat, 0), 0)
assert.equal(phonicTarget(cat, 1), 1)
assert.equal(phonicTarget(cat, 2), 2)
assert.equal(cat.phonics.segments[phonicTarget(cat, 2)].phoneme, 't')

// E04：拆开/连读/再来一次
const units = [{ file: 'k' }, { file: '' }, { file: 't' }]
const split = phonicPlaylist(units, 'split')
assert.deepEqual(split.indices, [0, 2])
assert.equal(split.word, false)
assert.equal(phonicPlaylist(units, 'blend').word, true)
const repeat = phonicPlaylist(units, 'repeat', 'split')
assert.equal(repeat.mode, 'split')
assert.equal(repeat.word, false)

// 主课：目标音随已练次数轮换，末段题不会永远 part=0
const build = tries => course({
  date: '2026-01-05',
  settings: { dailyNew: 10 },
  items: [{ id: 'cat', bucket: 'new', ability: 'phonics', row: { ...cat, tries } }],
}, {}).steps.find(s => s.mode === 'sound')
const partAt = tries => build(tries).part
const parts = [0, 1, 2].map(partAt)
assert.ok(new Set(parts).size > 1, '不同轮次应轮换 part，实际 ' + parts.join(','))
assert.equal(partAt(1), 2, '已练一次后应考末段 t')
assert.equal(cat.phonics.segments[partAt(1)].phoneme, 't')

console.log('E04–E06 phonics UI helpers: playlist, gap target, sound choices and part rotation passed')


