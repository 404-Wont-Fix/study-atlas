import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
const worker = (await import('data:text/javascript;base64,' + readFileSync('api/_worker.js').toString('base64'))).default
const db = new DatabaseSync(':memory:')
db.exec(readFileSync('database/init.sql', 'utf8'))
db.exec(readFileSync('database/upgrade-11.1-lesson-knowledge.sql', 'utf8'))
db.exec(readFileSync('database/upgrade-11.2-phonics.sql', 'utf8'))
db.exec(readFileSync('database/upgrade-11.3-phonics-report.sql', 'utf8'))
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
  const r = await worker.fetch(new Request('https://example.org/api/' + path, {
    method: data ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + env.TOKEN, 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
  }), env)
  const out = await r.json()
  assert.equal(r.status, status, path + ' ' + (out.error || ''))
  return out
}

const subject = db.prepare("SELECT s FROM subjects WHERE name='英语'").get().s
db.prepare('INSERT INTO vocabulary(s,word,meaning,tries) VALUES(?,?,?,?)').run(subject, 'cat', '猫', 0)
const seg = db.prepare(`INSERT INTO phonics_segments(word,start,end,letters,phoneme,phonemes,position,audio,accent,status,source)
  VALUES(?,?,?,?,?,?,?,?,?,'verified','报告测试')`)
;[[0, 1, 'c', 'k', 'k'], [1, 2, 'a', 'æ', 'ae'], [2, 3, 't', 't', 't']]
  .forEach(([start, end, letters, phoneme, audio], i) =>
    seg.run('cat', start, end, letters, phoneme, JSON.stringify([phoneme]), i, audio, 'en-GB'))

const plan = await call('study/plan')
const item = plan.items.find(x => x.row?.word === 'cat')
if (!item) console.log('ITEMS', JSON.stringify(plan.items.map(x => ({ id: x.id, b: x.bucket, a: x.ability, w: x.row?.word }))))
assert.ok(item?.row?.phonics?.segments?.length === 3)
const { record } = await import('../ui/lesson/course.ts')
const send = async events => call('folio', { batch: crypto.randomUUID(), round: crypto.randomUUID(), route: 'plan', events })
const fresh = () => {
  const row = db.prepare("SELECT * FROM word_book WHERE word='cat'").get()
  return { id: item.id, row: { ...item.row, rev: row.rev, tries: row.tries } }
}

// 听辨正确 + 写法错误，同一音素两种方向分列
await send([record({ mode: 'sound', id: item.id, part: 0 }, item.row, 'k', true, false, 1800, plan.date)])
const next = await fresh()
assert.ok(next?.row)
await send([record({ mode: 'phoneme', id: next.id, part: 0 }, next.row, 'c', false, true, 2400, plan.date)])

const report = await call('lesson/phonics/report?days=90')
assert.equal(report.migrated, true)
const heard = report.rows.find(x => x.phoneme === 'k' && x.direction === 'word_to_sound')
const written = report.rows.find(x => x.phoneme === 'k' && x.direction === 'sound_to_word')
assert.ok(heard && written, '听辨与写法必须分开聚合')
assert.equal(heard.letters, 'c')
assert.equal(heard.first_n, 1)
assert.equal(heard.first_ok, 1)
assert.equal(written.first_ok, 0)
assert.equal(written.helped, 1)
assert.ok(report.detail.some(x => x.word === 'cat' && x.letters === 'c'))

// 重复提交同一 actionId 不重复累计
const actionId = crypto.randomUUID()
const firstRun = fresh()
await send([{ ...record({ mode: 'sound', id: firstRun.id, part: 1 }, firstRun.row, 'æ', true, false, 1000, plan.date), actionId }])
const again = fresh()
try {
  await call('folio', {
    batch: crypto.randomUUID(), round: crypto.randomUUID(), route: 'plan',
    events: [{ ...record({ mode: 'sound', id: again.id, part: 1 }, again.row, 'æ', true, false, 1000, plan.date), actionId }],
  })
} catch {
  // 同一 actionId 允许以冲突拒绝，关键是不得新增事件
}
const n = db.prepare("SELECT count(*) n FROM word_events WHERE ability='phonics' AND phonics_letters='a'").get().n
assert.equal(n, 1, '同一 actionId 只累计一次')

// 未听过显示为空，不写 0 分
assert.ok(!report.rows.some(x => x.phoneme === 'ʃ'))

console.log('E09 phonics report: direction split, first answer, help, dedupe and empty samples passed')


