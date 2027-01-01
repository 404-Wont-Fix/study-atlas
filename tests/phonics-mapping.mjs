import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
const worker = (await import('data:text/javascript;base64,' + readFileSync('api/_worker.js').toString('base64'))).default
const db = new DatabaseSync(':memory:')
db.exec(readFileSync('database/init.sql', 'utf8'))
db.exec(readFileSync('database/upgrade-11.1-lesson-knowledge.sql', 'utf8'))
db.exec(readFileSync('database/upgrade-11.2-phonics.sql', 'utf8'))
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
async function call(path, data, status = 200) {
  const body = JSON.stringify(data)
  const r = await worker.fetch(new Request('https://example.org/api/' + path, {
    method: data ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + env.TOKEN, 'Content-Type': 'application/json' },
    body,
  }), env)
  const out = await r.json()
  assert.equal(r.status, status, path + ' ' + (out.error || ''))
  return out
}

const subject = db.prepare("SELECT s FROM subjects WHERE name='英语'").get().s
const words = [
  ['cat', '猫'], ['cup', '杯子'], ['kite', '风筝'], ['book', '书'],
  ['city', '城市'], ['ship', '船'], ['hour', '小时'], ['apple', '苹果'],
]
const insertWord = db.prepare('INSERT INTO vocabulary(s,word,meaning) VALUES(?,?,?)')
for (const [word, meaning] of words) insertWord.run(subject, word, meaning)
const idOf = word => db.prepare('SELECT id FROM vocabulary WHERE word=?').get(word).id
const legacy = {
  cat: [['c', 'k'], ['a', 'æ'], ['t', 't']],
  cup: [['c', 'k'], ['u', 'ʌ'], ['p', 'p']],
  ship: [['sh', 'ʃ'], ['i', 'ɪ'], ['p', 'p']],
  book: [['b', 'b'], ['oo', 'ʊ'], ['k', 'k']],
}
const note = db.prepare('INSERT INTO lesson_notes(id,info) VALUES(?,?)')
for (const [word, parts] of Object.entries(legacy)) note.run(idOf(word), JSON.stringify({ parts }))

const seg = (start, end, letters, phoneme, extra = {}) => ({
  start, end, letters, phoneme, audio: 'k', accent: 'en-GB', source: '审核:拼读表', ...extra,
})

// 1) 旧数据只读转换与字段字典
const audit = await call('lesson/phonics/audit')
assert.equal(audit.migrated, true)
assert.ok(audit.dictionary.some(x => x.name === 'start'), '字段字典包含 start')
const catRow = audit.rows.find(x => x.word === 'cat')
assert.equal(catRow.origin, 'legacy')
assert.equal(catRow.status, 'guided')
assert.equal(catRow.verified, false)
assert.equal(catRow.segments.length, 3)
assert.equal(catRow.segments[1].letters, 'a')
assert.equal(catRow.segments[1].origin, 'legacy')
assert.ok(audit.missing.some(x => x.word === 'cat' && x.code === 'LEGACY_ONLY'), '缺失清单标出仅旧数据')
assert.ok(audit.missing.some(x => x.word === 'apple' && x.code === 'NOT_MAPPED'), '缺失清单标出未映射')
assert.equal(db.prepare('SELECT count(*) n FROM phonics_segments').get().n, 0, '旧数据不落库')

// 2) cat 三段入库并通过审核
const catSaved = await call('lesson/phonics/audit', {
  word: 'cat', verify: true,
  segments: [seg(0, 1, 'c', 'k', {audio: 'k'}), seg(1, 2, 'a', 'æ', {audio: 'ae'}), seg(2, 3, 't', 't', {audio: 't'})],
})
assert.deepEqual(catSaved.rows.map(x => x.start), [0, 1, 2])
assert.ok(catSaved.rows.every(x => x.status === 'verified'))
assert.ok(catSaved.rows.every(x => x.audioReady))

// 3) ship 的 sh 取 [0,2)、book 尾 k 取 [3,4)
const shipSaved = await call('lesson/phonics/audit', {
  word: 'ship', verify: true,
  segments: [seg(0, 2, 'sh', 'ʃ', {audio: 'sh'}), seg(2, 3, 'i', 'ɪ', {audio: 'i'}), seg(3, 4, 'p', 'p', {audio: 'p'})],
})
assert.deepEqual(shipSaved.rows.map(x => [x.start, x.end]), [[0, 2], [2, 3], [3, 4]])
assert.equal(shipSaved.rows[0].letters, 'sh')
const bookSaved = await call('lesson/phonics/audit', {
  word: 'book', verify: true,
  segments: [seg(0, 1, 'b', 'b', {audio: 'b'}), seg(1, 3, 'oo', 'ʊ', {audio: 'oo'}), seg(3, 4, 'k', 'k', {audio: 'k'})],
})
assert.deepEqual(bookSaved.rows.map(x => [x.start, x.end]), [[0, 1], [1, 3], [3, 4]])

// 3b) 静音片段可随词通过审核，但不进入听辨题
const kiteSaved = await call('lesson/phonics/audit', {
  word: 'kite', verify: true,
  segments: [
    seg(0, 1, 'k', 'k', {audio: 'k'}), seg(1, 2, 'i', 'aɪ', {audio: 'ai'}),
    seg(2, 3, 't', 't', {audio: 't'}), seg(3, 4, 'e', '-', {audio: '', silent: true}),
  ],
})
assert.ok(kiteSaved.rows.every(x => x.status === 'verified'))
const kiteMap = await call('lesson/phonics/map?words=kite')
assert.equal(kiteMap.rows.kite.length, 3, '静音片段保留结构但不进听辨')
assert.ok(!kiteMap.rows.kite.some(x => x.silent))

// 4) 越界 / 重叠 / 错拼分别拒绝并定位字段
let bad = await call('lesson/phonics/audit', { word: 'cat', segments: [seg(0, 9, 'cat', 'k')] }, 400)
assert.equal(bad.code, 'PHONICS_OUT_OF_RANGE')
assert.equal(bad.field, 'end')
bad = await call('lesson/phonics/audit', {
  word: 'cat', segments: [seg(0, 2, 'ca', 'k'), seg(1, 3, 'at', 't')],
}, 400)
assert.equal(bad.code, 'PHONICS_OVERLAP')
assert.equal(bad.field, 'start')
bad = await call('lesson/phonics/audit', { word: 'cat', segments: [seg(0, 1, 'z', 'k')] }, 400)
assert.equal(bad.code, 'PHONICS_MISMATCH')
assert.equal(bad.field, 'letters')

// 5) 无录音 / 缺来源 / 一对多 都不能通过；静音可存为待审
bad = await call('lesson/phonics/audit', { word: 'kite', verify: true, segments: [seg(0, 1, 'k', 'k', {audio: ''})] }, 400)
assert.equal(bad.code, 'PHONICS_NO_AUDIO')
assert.equal(bad.field, 'audio')
bad = await call('lesson/phonics/audit', { word: 'city', verify: true, segments: [seg(0, 1, 'c', 's', {audio: 's', source: ''})] }, 400)
assert.equal(bad.code, 'PHONICS_NO_SOURCE')
assert.equal(bad.field, 'source')
bad = await call('lesson/phonics/audit', {
  word: 'city', verify: true,
  segments: [seg(0, 4, 'city', 's', {phonemes: ['s', 'ɪ', 't', 'i'], audio: 's'})],
}, 400)
assert.equal(bad.code, 'PHONICS_ONE_TO_MANY')
assert.equal(bad.field, 'phonemes')
const silent = await call('lesson/phonics/audit', {
  word: 'hour',
  segments: [seg(0, 1, 'h', '-', {audio: '', silent: true, source: '审核:静音示例'}), seg(1, 4, 'our', 'aʊ', {audio: '', source: '审核:静音示例'})],
})
assert.ok(silent.rows.every(x => x.status === 'guided'), '静音只入待审')

// 6) 学员端只读 verified：未通过审核的词不出映射
const before = await call('lesson/phonics/map?words=cat,cup,kite,city')
assert.equal(before.rows.cat.length, 3)
assert.equal(before.rows.cup, undefined)
assert.equal(before.rows.city, undefined)

const plan = await call('study/plan')
const catItem = plan.items.find(x => x.row && x.row.word === 'cat')
assert.ok(catItem && catItem.row.phonics.segments.length === 3, '计划只为已审词附映射')
const appleItem = plan.items.find(x => x.row && x.row.word === 'apple')
assert.ok(!appleItem || !appleItem.row.phonics, '未审词没有 phonics')

// 7) 判分用 verified 片段的下标，而不是固定 part=0
const { record } = await import('../ui/lesson/course.ts')
const catWord = plan.items.find(x => x.id === catItem.id).row
const batch = crypto.randomUUID()
function eventFor(part, input) {
  return record({ mode: 'sound', id: catItem.id, part }, catWord, input, true, false, 2000, plan.date)
}
const graded = await call('folio', { batch, round: batch, events: [eventFor(1, 'æ')], route: 'plan' })
assert.ok((await call("lesson/sounds?q=k")).rows.some(x=>x.word==="cat"&&x.segments[0].phoneme==="k"))
assert.ok(Array.isArray((await call("lesson/course")).steps))
assert.ok(graded.ok)
const good = db.prepare("SELECT ok,solo,ability FROM word_events WHERE entry_id=?").get(catItem.id)
assert.equal(good.ok, 1, '第二段 /æ/ 判对')
assert.equal(good.ability, 'phonics')
const wrongBatch = crypto.randomUUID()
const catAfter = db.prepare("SELECT * FROM word_book WHERE word='cat'").get()
await call('folio', {
  batch: wrongBatch, round: wrongBatch, route: 'plan',
  events: [record({ mode: 'sound', id: catItem.id, part: 1 }, { ...catWord, rev: catAfter.rev, tries: catAfter.tries }, 'k', false, false, 2000, plan.date)],
})
assert.equal(db.prepare('SELECT ok FROM word_events WHERE batch=?').get(wrongBatch).ok, 0, '错误音素判错')

// 7b) 课程只为已审映射排拼读题，未审词不排
const { course } = await import('../ui/lesson/course.ts')
const built = course({ ...plan, date: '2027-01-01' }, {})
const soundStep = built.steps.find(s => s.id === catItem.id && s.mode === 'sound')
assert.ok(soundStep, '已审词排入词→音素题')
assert.equal(typeof soundStep.part, 'number')
assert.ok(built.steps.some(s => s.id === catItem.id && s.mode === 'phoneme'), '已审词排入音素→字母题')
const appleRow = plan.items.find(x => x.row && x.row.word === 'apple')
assert.ok(!built.steps.some(s => appleRow && s.id === appleRow.id && s.mode === 'sound'), '未审词不出拼读题')

// 8) 修改已审内容回到待审，学习端立即不可见
const edited = await call('lesson/phonics/audit', {
  word: 'cat',
  segments: [seg(0, 1, 'c', 's', {audio: 's'}), seg(1, 2, 'a', 'æ', {audio: 'ae'}), seg(2, 3, 't', 't', {audio: 't'})],
})
assert.ok(edited.rows.every(x => x.status === 'guided'), '修改后回到待审')
const after = await call('lesson/phonics/map?words=cat')
assert.equal(after.rows.cat, undefined, '回到待审后学员端不再有映射')
const plan2 = await call('study/plan')
const cat2 = plan2.items.find(x => x.row && x.row.word === 'cat')
assert.ok(!cat2 || !cat2.row.phonics, '计划不再排拼读题')

// 9) 审核页可筛选类型与状态
const patterns = await call('lesson/phonics/audit?type=pattern')
assert.ok(Array.isArray(patterns.rows))
const guided = await call('lesson/phonics/audit?status=guided&q=cat')
assert.ok(guided.rows.every(x => x.status === 'guided' && x.word.includes('cat')))

console.log('Phonics mapping structure, audit gate and learner scope passed')
