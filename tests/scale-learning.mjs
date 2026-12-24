import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {performance} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'

const worker=(await import('data:text/javascript;base64,'+readFileSync('api/_worker.js').toString('base64'))).default

async function run(scale){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('database/init.sql','utf8'))
 const now=Math.floor(Date.now()/1000)
 db.exec('BEGIN')
 for(let i=0;i<scale;i++){
  const word=Array.from({length:4},(_,j)=>String.fromCharCode(97+Math.floor(i/26**j)%26)).join('')
  db.prepare('INSERT INTO vocabulary(s,word,meaning,example,tries,due) VALUES(?,?,?,?,?,?)').run('en',word,'词'+i,'Example '+word+'.',1,i%5===0?now-100:now+86400)
 }
 db.exec(`INSERT OR IGNORE INTO word_meta(word_id,mastery,legacy) SELECT id,2,1 FROM vocabulary`)
 db.exec(`INSERT OR IGNORE INTO word_path(id,met,last,state) SELECT id,${now-1000},${now-500},'{}' FROM vocabulary`)
 db.exec(`INSERT OR IGNORE INTO word_ability(word_id,ability,form,due,n,good,solo,reps)
  SELECT v.id,a.code,'',CASE WHEN a.code IN ('meaning_en_zh','spelling','context') AND v.rowid%5=0 THEN ${now-100} ELSE ${now+86400} END,
  CASE WHEN a.code IN ('meaning_en_zh','spelling','context') THEN 4 ELSE 0 END,
  CASE WHEN a.code IN ('meaning_en_zh','spelling','context') THEN 3 ELSE 0 END,
  CASE WHEN a.code IN ('meaning_en_zh','spelling','context') THEN 1 ELSE 0 END,
  CASE WHEN a.code IN ('meaning_en_zh','spelling','context') THEN 2 ELSE 0 END
  FROM vocabulary v CROSS JOIN (SELECT 'meaning_en_zh' code UNION ALL SELECT 'meaning_zh_en' UNION ALL SELECT 'context' UNION ALL SELECT 'audio_meaning' UNION ALL SELECT 'audio_word' UNION ALL SELECT 'spelling' UNION ALL SELECT 'recall' UNION ALL SELECT 'dictation' UNION ALL SELECT 'phonics') a`)
 db.exec('COMMIT')
 let queries=0
 const env={TOKEN:'sy1_'+randomBytes(32).toString('hex'),DB:{
  prepare(sql){queries++;const st=db.prepare(sql);let args=[];return {bind(...a){args=a;return this},first(){return st.get(...args)},run(){return {meta:st.run(...args)}},all(){return {results:st.all(...args)}}}},
  batch(arr){db.exec('BEGIN');try{const rows=arr.map(a=>a.all());db.exec('COMMIT');return rows}catch(e){db.exec('ROLLBACK');throw e}}
 }}
 const owner=env.TOKEN
 async function call(path){const r=await worker.fetch(new Request('https://example.org/api/'+path,{headers:{Authorization:'Bearer '+owner}}),env);const j=await r.json();assert.equal(r.status,200,path+' '+(j.error||''));return j}
 const t0=performance.now()
 const plan=await call('study/plan')
 const tPlan=performance.now()-t0
 const t1=performance.now()
 const due=await call('folio?mode=due&size=40')
 const tFolio=performance.now()-t1
 assert.ok(Array.isArray(plan.items))
 assert.ok(plan.items.length<=300, 'items '+plan.items.length+' due '+plan.due.available+' totalSec '+plan.totalSec)
 assert.ok(plan.totalSec<=plan.budget.seconds, 'plan exceeds budget')
 assert.ok(plan.new.scheduled<=10)
 assert.equal(plan.new.target,10)
 assert.ok(plan.due.core>=0&&plan.due.aux>=0)
 assert.ok(Array.isArray(due.rows))
 assert.ok(due.rows.length<=40)
 assert.ok(queries<=30,'query count '+queries)
 assert.ok(tPlan<2500,'plan time '+Math.round(tPlan))
 assert.ok(tFolio<1500,'folio time '+Math.round(tFolio))
 return {scale,planMs:Math.round(tPlan),folioMs:Math.round(tFolio),queries,dueNow:plan.due?.available,words:plan.mastery?Object.values(plan.mastery).reduce((a,b)=>a+b,0):0}
}

for(const n of [100,1000,3000]){
 const out=await run(n)
 console.log(out)
}
console.log('100/1000/3000 word performance checks passed')
