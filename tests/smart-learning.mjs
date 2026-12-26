import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'

const worker=(await import('data:text/javascript;base64,'+readFileSync('api/_worker.js').toString('base64'))).default
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('database/init.sql','utf8'))
db.exec(readFileSync('tests/fixtures/migrations/upgrade-ai.sql','utf8'))
const env={TOKEN:'sy1_'+randomBytes(32).toString('hex'),DB:{
 prepare(sql){const st=db.prepare(sql);let args=[];return {bind(...a){args=a;return this},first(){return st.get(...args)},run(){return {meta:st.run(...args)}},all(){return {results:st.all(...args)}}}},
 batch(arr){db.exec('BEGIN');try{const rows=arr.map(a=>a.all());db.exec('COMMIT');return rows}catch(e){db.exec('ROLLBACK');throw e}}
}}
const web=env.TOKEN
let ai
async function call(path,data,status=200,key=path.startsWith('ai/')?ai:web){
 const r=await worker.fetch(new Request('https://example.org/api/'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined}),env)
 const json=await r.json();assert.equal(r.status,status,path+' '+(json.error||''));return json
}
const uuid=()=>crypto.randomUUID()
const base=Math.floor(Date.now()/1000)-30*86400
const dayFor=at=>new Date((at+28800)*1000).toISOString().slice(0,10)
const session=uuid()

await call('ai/subjects',undefined,401,web)
ai=(await call('ai-key',{action:'generate'})).key
await call('ai/words',{words:[
 {word:'alpha',meaning:'阿尔法'},{word:'bravo',meaning:'布拉沃'},{word:'study',meaning:'学习'},{word:'go',meaning:'去'},{word:'focus',meaning:'集中'}
]})
let rows=(await call('folio?mode=fresh')).rows
const find=w=>rows.find(x=>x.word===w)
let alpha=find('alpha')
assert.ok(alpha)

async function send(item,{kind='独立回忆',ability,input,at,round=uuid(),extra={},entryType='word',form=''}){
 const body={batch:uuid(),round,session,events:[{id:item.id,rev:item.rev,base:item.tries,entryType,kind,ability,form,day:dayFor(at),input,seconds:3,at,study:false,...extra}]}
 const res=await call('folio',body)
 return {res,item:entryType==='phrase'?res.phrases?.[0]:res.rows?.[0]}
}

let r=await send(alpha,{kind:'初识',input:'',at:base})
assert.equal(r.res.reasons[0].reason,'first_exposure')
alpha=r.item
assert.equal(alpha.mastery,1)
assert.equal(alpha.abilities.meaning_en_zh?.n??0,0)

r=await send(alpha,{kind:'词义认读',ability:'meaning_en_zh',input:'alpha',at:base+120,round:uuid()})
assert.equal(r.res.reasons[0].reason,'independent_correct')
alpha=r.item
assert.equal(alpha.mastery,2)
assert.equal(alpha.abilities.meaning_en_zh.streak,1)
assert.equal(alpha.abilities.meaning_en_zh.solo_days,1)
assert.ok(alpha.abilities.meaning_en_zh.stability>0)
assert.ok(alpha.abilities.meaning_en_zh.due>base+120)

for(const offset of [360,86400-300]){
 alpha=(await send(alpha,{kind:'词义认读',ability:'meaning_zh_en',input:'alpha',at:base+offset,round:uuid()})).item
}
r=await send(alpha,{kind:'词义认读',ability:'meaning_en_zh',input:'alpha',at:base+86400+120,round:uuid()})
assert.equal(r.res.reasons[0].reason,'independent_correct')
alpha=r.item
assert.equal(alpha.mastery,3,JSON.stringify({abilities:alpha.abilities,mastery:alpha.mastery}))
assert.equal(alpha.abilities.meaning_en_zh.streak,2)
assert.equal(alpha.abilities.meaning_en_zh.solo_days,2)

// Two distinct verified contexts are required for L4.
const ctxA='ctx-alpha-a',ctxB='ctx-alpha-b'
db.prepare("INSERT INTO word_contexts(id,word_id,kind,sentence,translation,status,checksum,source) VALUES(?,?,?,?,?,'verified',?,'test')").run(ctxA,alpha.id,'meaning','Alpha is the first letter.','阿尔法是第一个字母。','a')
db.prepare("INSERT INTO word_contexts(id,word_id,kind,sentence,translation,status,checksum,source) VALUES(?,?,?,?,?,'verified',?,'test')").run(ctxB,alpha.id,'meaning','I learned alpha today.','我今天学了阿尔法。','b')
r=await send(alpha,{kind:'句中词义',ability:'context',input:'alpha',at:base+2*86400+120,round:uuid(),extra:{contextId:ctxA}})
assert.equal(r.res.reasons[0].reason,'independent_correct')
alpha=r.item
assert.equal(alpha.mastery,3)
assert.equal(alpha.abilities.context.solo,1)
r=await send(alpha,{kind:'句中词义',ability:'context',input:'alpha',at:base+3*86400+120,round:uuid(),extra:{contextId:ctxB}})
assert.equal(r.res.reasons[0].reason,'independent_correct')
alpha=r.item
assert.equal(alpha.mastery,4,JSON.stringify({mastery:alpha.mastery,context:alpha.abilities.context}))
assert.equal(alpha.abilities.context.context_solos,2)
assert.equal(JSON.parse(alpha.abilities.context.solo_contexts).length,2)

// L5: recall across two days plus spelling streak 2.
r=await send(alpha,{kind:'独立回忆',ability:'recall',input:'alpha',at:base+4*86400+120,round:uuid()})
alpha=r.item
r=await send(alpha,{kind:'独立回忆',ability:'recall',input:'alpha',at:base+5*86400+120,round:uuid()})
alpha=r.item
assert.equal(alpha.mastery,4)
r=await send(alpha,{kind:'拼写',ability:'spelling',input:'alpha',at:base+5*86400+300,round:uuid()})
alpha=r.item
r=await send(alpha,{kind:'拼写',ability:'spelling',input:'alpha',at:base+6*86400+120,round:uuid()})
alpha=r.item
assert.equal(alpha.mastery,5,JSON.stringify({mastery:alpha.mastery,recall:alpha.abilities.recall,spelling:alpha.abilities.spelling}))

// Ability isolation: a spelling failure must not reset meaning recognition.
const meaningBefore=alpha.abilities.meaning_en_zh
r=await send(alpha,{kind:'拼写',ability:'spelling',input:'wrong',at:base+7*86400+120,round:uuid()})
alpha=r.item
assert.equal(r.res.reasons[0].reason,'incorrect')
assert.equal(alpha.abilities.meaning_en_zh.streak,meaningBefore.streak)
assert.equal(alpha.abilities.meaning_en_zh.solo,meaningBefore.solo)

// Same-round, guess, hint, retry and wrong reasons on another word.
let bravo=find('bravo')
let br=await send(bravo,{kind:'初识',input:'',at:base+8*86400})
bravo=br.item
let round=uuid()
br=await send(bravo,{kind:'独立回忆',ability:'recall',input:'bravo',at:base+8*86400+120,round,extra:{study:true}})
assert.equal(br.res.reasons[0].reason,'first_exposure')
bravo=br.item
br=await send(bravo,{kind:'独立回忆',ability:'recall',input:'bravo',at:base+8*86400+200,round,extra:{study:true}})
assert.equal(br.res.reasons[0].reason,'same_round')
bravo=br.item
br=await send(bravo,{kind:'独立回忆',ability:'recall',input:'bravo',at:base+8*86400+400,round:uuid(),extra:{guess:true}})
assert.equal(br.res.reasons[0].reason,'guessed')
bravo=br.item
br=await send(bravo,{kind:'独立回忆',ability:'recall',input:'bravo',at:base+8*86400+600,round:uuid(),extra:{help:true}})
assert.equal(br.res.reasons[0].reason,'hinted')
bravo=br.item
br=await send(bravo,{kind:'独立回忆',ability:'recall',input:'bravo',at:base+8*86400+800,round:uuid(),extra:{retry:true}})
assert.equal(br.res.reasons[0].reason,'corrected')
bravo=br.item
br=await send(bravo,{kind:'独立回忆',ability:'recall',input:'nope',at:base+8*86400+1000,round:uuid()})
assert.equal(br.res.reasons[0].reason,'incorrect')

// Phrase entries are independent from component words.
const phraseRow=(await call('phrases',{text:'focus on',meaning:'专注于',kind:'collocation',example:'Focus on your study.'})).rows[0]
assert.ok(phraseRow.id)
let phrase=(await call('phrases?mode=fresh')).rows.find(p=>p.id===phraseRow.id)
assert.equal(phrase.seen,0)
assert.equal(phrase.mastery,0)
const focusWord=find('focus')
assert.ok(focusWord)
const pr=await send(phrase,{entryType:'phrase',kind:'词义认读',ability:'meaning_en_zh',input:'focus on',at:base+9*86400})
assert.equal(pr.res.reasons[0].reason,'first_exposure')
phrase=pr.item
assert.equal(phrase.mastery,1)
assert.equal(phrase.abilities.meaning_en_zh.n,1)
const pr2=await send(phrase,{entryType:'phrase',kind:'词义认读',ability:'meaning_en_zh',input:'focus on',at:base+9*86400+120,round:uuid()})
assert.equal(pr2.res.reasons[0].reason,'independent_correct')
phrase=pr2.item
assert.equal(phrase.abilities.meaning_en_zh.solo,1)

// Forms: generated regular/irregular forms and independent form practice.
const studyWord=find('study')
const forms=await call('forms?id='+studyWord.id)
assert.ok(forms.generated.some(x=>x.form==='studies'))
assert.ok(forms.generated.some(x=>x.form==='studied'))
assert.ok(forms.generated.some(x=>x.form==='studying'))
const goWord=find('go')
await call('forms',{id:goWord.id,form:'went',formType:'past',irregular:true})
const goForms=await call('forms?id='+goWord.id)
assert.ok(goForms.forms.some(x=>x.form==='went'))

// Daily plan endpoint is usable and bounded.
const plan=await call('study/plan')
assert.ok(Array.isArray(plan.items))
assert.ok(Number.isFinite(plan.totalSec))
assert.ok(plan.counts.total===plan.items.length)
assert.ok(plan.counts.new<=10)

// Learning metadata.
const meta=await call('meta/learning')
assert.equal(meta.abilities.length,9)
assert.equal(meta.abilities.find(x=>x.code==='context').label,'句中词义')

// Legacy migration: ordinary counts import; only explicit solo evidence is preserved; repeatable.
const legacy=new DatabaseSync(':memory:')
legacy.exec(readFileSync('database/init.sql','utf8'))
legacy.exec(`INSERT INTO vocabulary(s,word,meaning,example) VALUES('en','legacy','旧词','Legacy example.')`)
const legacyId=legacy.prepare("SELECT id FROM vocabulary WHERE word='legacy'").get().id
legacy.prepare('UPDATE word_path SET met=?,last=?,state=? WHERE id=?').run(base,base+100,JSON.stringify({词义认读:{at:base,n:4,good:3,errors:1,weak:0,due:base+600},拼写:{at:base+100,n:2,good:1,errors:1,weak:1,due:base+900}}),legacyId)
legacy.exec(`INSERT INTO learning_batches(batch,kind,events) VALUES('legacy-batch','词义认读','[{"key":"${legacyId}","day":"2026-01-01","ok":1,"solo":0,"seconds":3,"fresh":1,"reason":"first_exposure"}]')`)
legacy.exec('DELETE FROM smart_migrations')
legacy.exec(readFileSync('tests/fixtures/migrations/upgrade-6.0.sql','utf8'))
legacy.exec(readFileSync('tests/fixtures/migrations/upgrade-6.0.sql','utf8'))
const la=legacy.prepare("SELECT ability,n,solo,streak,legacy_merged FROM word_ability WHERE word_id=? AND ability='meaning_en_zh'").get(legacyId)
assert.equal(la.n,4)
assert.equal(la.solo,0)
assert.equal(la.streak,0)
assert.equal(la.legacy_merged,1)
assert.equal(legacy.prepare('SELECT mastery FROM word_meta WHERE word_id=?').get(legacyId).mastery,1)
assert.equal(legacy.prepare('SELECT count(*) n FROM word_events').get().n,1)
assert.equal(legacy.prepare('SELECT count(*) n FROM smart_migrations').get().n,1)

console.log('Phase 2 learning, FSRS, phrases, forms, plan and migration checks passed')
