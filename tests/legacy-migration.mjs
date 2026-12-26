import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const db=new DatabaseSync(':memory:')
db.exec(readFileSync('database/init.sql','utf8'))
const base=Math.floor(Date.now()/1000)-40*86400
const addWord=word=>{
  db.prepare("INSERT INTO vocabulary(s,word,meaning,example) VALUES('en',?,?,'Example.')").run(word,word+'释义')
  return db.prepare('SELECT id FROM vocabulary WHERE word=?').get(word).id
}
const ordinary=addWord('ordinary')
const evidenced=addWord('evidenced')
const stateOnly=addWord('stateonly')
const setState=(id,state,met=base)=>db.prepare('UPDATE word_path SET met=?,last=?,state=? WHERE id=?').run(met,met+100,JSON.stringify(state),id)
setState(ordinary,{词义认读:{at:base,n:4,good:3,errors:1,solo:0,streak:0,weak:0,due:base+600}})
setState(evidenced,{词义认读:{at:base,n:4,good:3,errors:1,solo:2,streak:2,weak:0,due:base+600}})
setState(stateOnly,{词义认读:{at:base,n:2,good:2,errors:0,solo:2,streak:2,weak:0,due:base+600}})
const batch=(id,name,events)=>db.prepare('INSERT INTO learning_batches(batch,kind,events) VALUES(?,?,?)').run(name,'词义认读',JSON.stringify(events.map(e=>({key:id,...e}))))
batch(ordinary,'ordinary-batch',[{day:'2026-01-01',ok:1,solo:0,seconds:3,fresh:1,reason:'first_exposure'}])
batch(evidenced,'evidenced-batch-a',[{day:'2026-01-02',ok:1,solo:1,seconds:3,fresh:0,reason:'independent_correct'}])
batch(evidenced,'evidenced-batch-b',[{day:'2026-01-03',ok:1,solo:1,seconds:3,fresh:0,reason:'independent_correct'}])
db.exec('DELETE FROM smart_migrations')
const upgrade=readFileSync('tests/fixtures/migrations/upgrade-6.0.sql','utf8')
db.exec(upgrade)
db.exec(upgrade)

const row=id=>db.prepare("SELECT * FROM word_ability WHERE word_id=? AND ability='meaning_en_zh'").get(id)
const meta=id=>db.prepare('SELECT mastery FROM word_meta WHERE word_id=?').get(id).mastery
const ordinaryRow=row(ordinary)
assert.equal(ordinaryRow.n,4)
assert.equal(ordinaryRow.good,3)
assert.equal(ordinaryRow.solo,0)
assert.equal(ordinaryRow.solo_days,0)
assert.equal(meta(ordinary),1)

const evidencedRow=row(evidenced)
assert.equal(evidencedRow.solo,2)
assert.equal(evidencedRow.solo_days,2)
assert.ok(evidencedRow.streak>=2)
assert.equal(meta(evidenced),3)

const stateOnlyRow=row(stateOnly)
assert.equal(stateOnlyRow.solo,2)
assert.equal(stateOnlyRow.solo_days,0)
assert.equal(meta(stateOnly),2)

assert.equal(db.prepare("SELECT count(*) n FROM word_events WHERE word_id=? AND solo=1").get(evidenced).n,2)
assert.equal(db.prepare("SELECT count(*) n FROM word_events WHERE word_id=? AND solo=0").get(ordinary).n,1)
assert.equal(db.prepare('SELECT count(*) n FROM smart_migrations').get().n,1)
db.exec(upgrade)
assert.equal(row(evidenced).solo,2)
assert.equal(meta(evidenced),3)

console.log('Legacy migration preserves evidenced solo and rejects ordinary correctness')
