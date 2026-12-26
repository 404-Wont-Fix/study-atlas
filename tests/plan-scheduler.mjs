import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {PLAN_CORE_ABILITIES,PLAN_AUX_ABILITIES} from '../backend/learning/plan.js'

assert.deepEqual(PLAN_CORE_ABILITIES,['meaning_en_zh','meaning_zh_en','context']);
assert.ok(PLAN_AUX_ABILITIES.includes('recall'));
assert.ok(PLAN_AUX_ABILITIES.includes('spelling'));
const worker=(await import('data:text/javascript;base64,'+readFileSync('api/_worker.js').toString('base64'))).default
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('database/init.sql','utf8'))
db.exec(readFileSync('tests/fixtures/migrations/upgrade-ai.sql','utf8'))
const env={TOKEN:'sy1_'+randomBytes(32).toString('hex'),DB:{
  prepare(sql){const st=db.prepare(sql);let args=[];return {bind(...a){args=a;return this},first(){return st.get(...args)},run(){return {meta:st.run(...args)}},all(){return {results:st.all(...args)}}}},
  batch(arr){db.exec('BEGIN');try{const rows=arr.map(a=>a.all());db.exec('COMMIT');return rows}catch(e){db.exec('ROLLBACK');throw e}}
}}
const call=async(path,data)=>{
  const r=await worker.fetch(new Request('https://example.org/api/'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+env.TOKEN,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined}),env)
  const json=await r.json()
  assert.equal(r.status,200,path+' '+(json.error||''))
  return json
}
const now=Math.floor(Date.now()/1000)
const addWord=(word,seen=false)=>{
  db.prepare('INSERT INTO vocabulary(s,word,meaning,example,tries) VALUES(?,?,?,?,?)').run('en',word,word+'释义','Example '+word+'.',seen?1:0)
  return db.prepare('SELECT id FROM vocabulary WHERE word=?').get(word).id
}
const newWords=Array.from({length:10},(_,i)=>addWord('newword'+String.fromCharCode(97+i)))
const dueWords=Array.from({length:24},(_,i)=>addWord('dueword'+String.fromCharCode(97+i),true))
for(const id of dueWords){
  db.prepare('INSERT OR IGNORE INTO word_meta(word_id,mastery,legacy,exam_weight) VALUES(?,1,1,?)').run(id,id===dueWords[0]?3:1)
  db.prepare('INSERT OR IGNORE INTO word_path(id,met,last,rev,state) VALUES(?,?,?,?,?)').run(id,now-86400*20,now-86400,1,'{}')
  db.prepare("INSERT OR IGNORE INTO word_contexts(id,word_id,kind,sentence,translation,options,answer_key,source,status,checksum) VALUES(?,?,?,?,?,?,?,?,?,?)").run('ctx:'+id,id,'meaning','Dueword sentence.','释义','[]','释义','test','verified','x'+id)
  for(const [ability,dueDays] of [['meaning_en_zh',8],['context',4],['spelling',12],['recall',15]]){
    db.prepare('INSERT OR IGNORE INTO word_ability(word_id,ability,form,due,n,good,errors,solo,streak,weak,lapses,retrievability,last_at,last_review) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,ability,'',now-dueDays*86400,4,3,1,1,1,ability==='spelling'?1:0,1,0.3,now-dueDays*86400,now-dueDays*86400)
  }
}
const dueBefore=db.prepare('SELECT count(*) n FROM word_ability WHERE due>0 AND due<=?').get(now).n
const plan=await call('study/plan')
assert.equal(plan.new.target,10)
assert.equal(plan.new.scheduled,10)
assert.equal(plan.new.shortfall,0)
assert.equal(plan.budget.minutes,25)
assert.equal(plan.budget.seconds,1500)
assert.ok(plan.totalSec<=plan.budget.seconds, 'budget exceeded')
assert.equal(plan.counts.total,plan.items.length)
assert.equal(new Set(plan.items.map(x=>x.id+'|'+x.ability)).size,plan.items.length,'duplicate ability task')
assert.ok(plan.items.some(x=>x.bucket==='new'))
assert.ok(plan.items.some(x=>x.bucket==='core'))
assert.ok(plan.items.some(x=>x.bucket==='aux'))
assert.ok(plan.items.some(x=>x.id===dueWords[0]),'high exam weight core word not prioritized')
assert.ok(plan.items.every(x=>x.row&&x.row.id===x.id),'plan item lacks row payload')
assert.ok(plan.due.coreBacklog>0)
assert.ok(plan.due.fullDueMinutes>plan.estimatedMinutes)
assert.equal(plan.due.available,plan.due.total)
assert.equal(db.prepare('SELECT count(*) n FROM word_ability WHERE due>0 AND due<=?').get(now).n,dueBefore,'planner must not mutate due')

await call('study/plan',{dailyMinutes:30,dailyNew:10})
const plan30=await call('study/plan')
assert.equal(plan30.budget.minutes,30)
assert.equal(plan30.budget.seconds,1800)
assert.ok(plan30.totalSec<=plan30.budget.seconds)
assert.equal(plan30.new.scheduled,10)

const noNewDb=db
for(const id of newWords)noNewDb.prepare('UPDATE vocabulary SET tries=1 WHERE id=?').run(id)
const noNew=await call('study/plan')
assert.equal(noNew.new.target,10)
assert.equal(noNew.new.scheduled,0)
assert.equal(noNew.new.shortfall,10)
assert.ok(noNew.items.every(x=>x.bucket!=='new'))

console.log('Budgeted plan prioritizes core, defers auxiliary, keeps due intact and enforces ten new words')
