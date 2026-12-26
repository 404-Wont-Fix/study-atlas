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
await call('ai/words',{words:[{word:'cup',meaning:'杯子'},{word:'pen',meaning:'笔'}]})
let rows=(await call('folio?mode=fresh')).rows
assert.equal(rows.length,2)
let now=Math.floor(Date.now()/1000)-180
const day=new Date((now+28800)*1000).toISOString().slice(0,10)
const sample=(w,input,kind='独立回忆',extra={})=>({batch:crypto.randomUUID(),round:crypto.randomUUID(),events:[{id:w.id,rev:w.rev,base:w.tries,kind,day,input,seconds:3,at:now-200,...extra}]})
const data=sample(rows[0],'','初识')
const result=await call('folio',data)
await call('folio',data)
await call('folio',{...data,batch:crypto.randomUUID()},409)
await call('ai/folio',data,403)
assert.equal((await call('folio')).fresh,1)
let item=result.rows[0]
for(const guess of [true,false,false]){
 now+=100
 const next=sample(item,'cup','独立回忆',{guess})
 item=(await call('folio',next)).rows[0]
}
assert.equal(item.state.独立回忆.streak,2)
assert.equal((await call('insights')).words.passed,1)
assert.equal((await call('ai/insights?days=7')).words.total,2)
assert.equal((await call('ai/calendar')).tools.reduce((n,t)=>n+t.seconds,0),12)
const gap=sample(item,"xxp","拼写",{help:true});item=(await call("folio",gap)).rows[0];assert.equal(item.state.拼写.errors,1)
const ear=sample(item,"cup","听音选义",{guess:true}); item=(await call("folio",ear)).rows[0];assert.equal(item.state.听音选义.weak,1);assert.equal(item.state.听音选义.streak,0);assert.ok(Array.isArray((await call("folio")).recent))
await call('word',{action:'delete',id:item.id,confirm:'cup',tries:item.tries})
assert.equal(db.prepare('SELECT count(*) n FROM word_path').get().n,1)
console.log('Folio study and analytics passed')
