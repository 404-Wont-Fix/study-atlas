import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
const w=(await import('data:text/javascript;base64,'+readFileSync('api/_worker.js').toString('base64'))).default
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('database/init.sql','utf8'))
db.exec(readFileSync('tests/fixtures/migrations/upgrade-ai.sql','utf8'))
const env={TOKEN:'sy1_'+randomBytes(32).toString('hex'),DB:{
 prepare(sql){
  const st=db.prepare(sql);let args=[]
  return {bind(...a){args=a;return this},first(){return st.get(...args)},run(){return {meta:st.run(...args)}},all(){return {results:st.all(...args)}}}
 },
 batch(arr){db.exec('BEGIN');try{const rows=arr.map(a=>a.all());db.exec('COMMIT');return rows}catch(e){db.exec('ROLLBACK');throw e}}
}}
let web=env.TOKEN,ai
async function call(path,data,status=200,key=path.startsWith('ai/')?ai:web){
 const body=JSON.stringify(data)
 const r=await w.fetch(new Request('https://example.org/api/'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body}),env)
 const json=await r.json();assert.equal(r.status,status,path+' '+(json.error||''));return json
}
await call('ai/subjects',undefined,401,web)
ai=(await call('ai-key',{action:'generate'})).key
db.exec(readFileSync('tests/fixtures/migrations/upgrade-7.sql','utf8'))
await call('ai/ai-ledger',undefined,403)
await call('ai/repair',{},403)
await call('ai-ledger')
const body={schema:'compact-1',papers:[{p:'DEMO',s:'en',v:1,title:'小测',type:'练习',rows:[['single','A?', ['yes','no'],['A'],'示例',['概念']],['fill','__',[],[['a']],'填空',['字母']]]}]}
assert.equal((await call('ai/publish',body)).verified,true)
assert.equal((await call('ai/publish',body)).verified,true)
const x=await call('ai/brief?s=en')
assert.equal(x.pending[0][2],2)
assert.equal((await call('ai/brief?s=en&rev='+x.rev)).unchanged,true)
const id=crypto.randomUUID()
await call('attempt',{schema:'1.0',id,p:'DEMO',v:1,seconds:10,answers:[{id:'q1',c:'guessed',x:['A'],flag:false},{id:'q2',x:[],c:'unknown',flag:false}]})
assert.equal((await call('ai/review-slice?s=en')).rows.length,2)
assert.equal((await call('ai/review-slice?s=ds')).rows.length,0)
assert.equal((await call('review-slice?s=en&k=字母')).rows.length,1)
const fix={nonce:crypto.randomUUID(),id,i:1,ok:true,assisted:false}
await call('repair',fix);await call('repair',fix)
const report=await call('exam-map?days=7')
assert.equal(report.repairs.n,1)
assert.equal(report.subjects[0].solo,0)
assert.equal(report.topics.length,2)
assert.notEqual((await call('ai/brief?s=en')).rev,x.rev)
assert.equal((await call('ai/words',{rows:[['desk','桌子','This is a desk.']]})).rows.length,1)
await call('learning-report?days=7')
console.log('Tutor digest, compact writes, repair and analytics passed')
env.AI_ENABLED='true'
env.AI={run:async()=>({response:'<think>plan</think>\n```json\n{"sentence":"This is a desk.","translation":"这是一张桌子。"}\n```',usage:{prompt_tokens:60,completion_tokens:24}})}
await call('ai-service/config',{enabled:true})
let task={task:'example',input:{word:'desk',meaning:'桌子'},requestId:'desk7'}
assert.equal((await call('ai-service/task',task)).result.sentence,'This is a desk.')
assert.equal((await call('ai-service/task',task)).cached,true)
env.AI.run=async()=>({response:'{"sentence":"There is a desk.","translation":"有一张书桌。"}',usage:{prompt_tokens:50,completion_tokens:10}})
const bad=await call('ai-service/task',{...task,input:{word:'he',meaning:'他'},requestId:'he7'})
assert.equal(bad.detail,'missing_word')
assert.ok(bad.usage.neurons>0)
assert.equal((await call('ai-ledger')).rows.length,2)
assert.deepEqual((await call('practice-pool')).rows,[])
console.log('AI parsing, boundary checks, failure accounting and caching passed')
db.prepare('INSERT INTO tutor_paper7(payload) VALUES(?)').run(JSON.stringify({...body.papers[0],p:'PAPER2'}))
assert.equal(db.prepare("SELECT n FROM v_ai_paper_summary WHERE p='PAPER2'").get().n,2)
db.prepare('INSERT INTO tutor_words7(payload) VALUES(?)').run(JSON.stringify([['tea','茶']]))
assert.equal(db.prepare("SELECT meaning FROM vocabulary WHERE word='tea'").get().meaning,'茶')
