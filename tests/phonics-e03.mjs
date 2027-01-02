import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
const worker = (await import('data:text/javascript;base64,' + readFileSync('api/_worker.js').toString('base64'))).default
const db = new DatabaseSync(':memory:')
db.exec(readFileSync('database/init.sql', 'utf8'))
db.exec(readFileSync('database/upgrade-11.1-lesson-knowledge.sql', 'utf8'))
db.exec(readFileSync('database/upgrade-11.2-phonics.sql', 'utf8'))
const env = {
  TOKEN: 'sy1_' + randomBytes(32).toString('hex'),
  DB: {
    prepare(sql) {
      const st = db.prepare(sql)
      let args = []
      return {
        bind(...a) { args = a; return this },
        first() { return st.get(...args) },
        run() { return { meta: st.run(...args) } },
        all() { return { results: st.all(...args) } },
      }
    },
    batch(arr) {
      db.exec('BEGIN')
      try { const rows = arr.map(a => a.all()); db.exec('COMMIT'); return rows }
      catch (e) { db.exec('ROLLBACK'); throw e }
    },
  },
}
async function call(path, status = 200) {
  const r = await worker.fetch(new Request('https://example.org/api/' + path, {
    headers: { Authorization: 'Bearer ' + env.TOKEN },
  }), env)
  const out = await r.json()
  assert.equal(r.status, status, path + ' ' + (out.error || ''))
  return out
}

const subject = db.prepare("SELECT s FROM subjects WHERE name='英语'").get().s
const addWord = db.prepare('INSERT INTO vocabulary(s,word,meaning,tries) VALUES(?,?,?,?)')
const seg = db.prepare(`INSERT INTO phonics_segments(word,start,end,letters,phoneme,phonemes,position,audio,accent,status,source)
  VALUES(?,?,?,?,?,?,?,?,?,'verified','检索测试')`)
const add = (word, meaning, segs, seen = 1) => {
  addWord.run(subject, word, meaning, seen)
  segs.forEach(([start, end, letters, phoneme, audio], i) =>
    seg.run(word, start, end, letters, phoneme, JSON.stringify([phoneme]), i, audio, 'en-GB'))
}
add('cat', '猫', [[0, 1, 'c', 'k', 'k'], [1, 2, 'a', 'æ', 'ae'], [2, 3, 't', 't', 't']])
add('kite', '风筝', [[0, 1, 'k', 'k', 'k'], [1, 2, 'i', 'ai', 'ai'], [2, 4, 'te', 't', 't']])
add('book', '书', [[0, 1, 'b', 'b', 'b'], [1, 3, 'oo', 'ʊ', 'u'], [3, 4, 'k', 'k', 'k']])
add('city', '城市', [[0, 1, 'c', 's', 's'], [1, 2, 'i', 'ɪ', 'i'], [2, 3, 't', 't', 't'], [3, 4, 'y', 'i', 'ii']])
add('koala', '考拉', [[0, 1, 'k', 'k', 'k']], 0)
for (let i = 0; i < 105; i++) {
  const word = 'k' + String.fromCharCode(97 + (i % 26)) + String.fromCharCode(97 + Math.floor(i / 26))
  add(word, '练习词' + i, [[0, 1, 'k', 'k', 'k']])
}

// 1) /k/ 同音检索：cat、kite、book 命中，位置正确；city 排除
const pages = []
for (let offset = 0; offset < 120; offset += 24)
  pages.push(await call('lesson/sounds?q=' + encodeURIComponent('/k/') + '&mode=phoneme&offset=' + offset))
const k = { rows: pages.flatMap(x => x.rows) }
const words = k.rows.map(x => x.word)
for (const word of ['cat', 'kite', 'book']) assert.ok(words.includes(word), word + ' 应命中 /k/')
assert.ok(!words.includes('city'), 'city 的 c 是 /s/，不得命中 /k/')
const cat = k.rows.find(x => x.word === 'cat')
assert.deepEqual([cat.segments[0].start, cat.segments[0].end], [0, 1])
assert.equal(cat.segments[0].letters, 'c')
const book = k.rows.find(x => x.word === 'book')
assert.equal(book.segments[0].start, 3, 'book 的 k 位于 [3,4)')
assert.ok(k.rows.every(x => x.segments.some(s => s.phoneme === 'k')))

// 2) 样本表：city 显示排除原因
const search = await call('lesson/phonics/search?q=' + encodeURIComponent('/k/') + '&mode=phoneme')
const city = search.rows.find(x => x.word === 'city')
assert.ok(city && !city.included, 'city 应进入样本表且未入选')
assert.ok(city.reasons.includes('音素不符'), 'city 的排除原因是音素不符')
assert.ok(search.counts['音素不符'] >= 1)

// 3) 分页：第 101 条可检出
let found = false
for (let offset = 0; offset <= 120; offset += 24) {
  const page = await call('lesson/sounds?q=k&mode=phoneme&offset=' + offset)
  if (page.rows.length) found = true
  if (offset === 96) assert.ok(page.rows.length > 0, 'offset=96 应仍有条目')
}
assert.ok(found)

// 4) 周日/仅复习排除未学词
const review = await call('lesson/sounds?q=k&mode=phoneme&review=1')
assert.ok(!review.rows.some(x => x.word === 'koala'), '未学词在仅复习日不得出现')
let koala
for (let offset = 0; offset < 120 && !koala; offset += 24) {
  const page = await call('lesson/phonics/search?q=koala&mode=word&review=1&offset=' + offset)
  koala = page.rows.find(x => x.word === 'koala')
}
assert.ok(koala && !koala.included && koala.reasons.includes('未学'))

// 5) 新审核词无需改代码即可加入
add('kangaroo', '袋鼠', [[0, 1, 'k', 'k', 'k']])
const later = await call('lesson/sounds?q=k&mode=phoneme')
assert.ok(later.rows.some(x => x.word === 'kangaroo'), '新审核词应自动出现')

console.log('E03 phonics search: /k/ hits, sample reasons, pagination, review gate and new words passed')

