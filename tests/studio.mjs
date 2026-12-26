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
const cal=()=>call('ai/calendar')
const day=(await cal()).today
await call('mark',{day:'2099-12-31',on:true},400)
await call('mark',{day:'2025-02-29',on:true},400)
await call('ai/mark',{day,on:true},403)
for(let i=0;i<2;i++)await call('mark',{day:'2024-02-29',on:true})
assert.equal((await cal()).marks.length,1)
assert.equal((await cal()).marks[0].kind,'makeup')
let goal={title:'目标',day:'2028-02-29',action:'save',main:true}
const {id}=await call('plan',goal)
const second=await call('plan',{...goal,title:'目标乙'})
assert.equal((await cal()).plans[0].id,second.id)
await call('plan',{...goal,id,day})
assert.equal((await cal()).plans[0].id,id)
await call('plan',{...goal,id,day,action:'delete'})
assert.equal((await cal()).plans.length,1)
const info={ipa:'kæt',parts:[['c','k'],['a','æ'],['t','t']]}
const words=[{word:'cat',meaning:'猫',info},{word:'dog',meaning:'狗'}]
await call('ai/words',{words})
await call('ai/words',{words})
const row=(await call('ai/words?detail=1')).rows[0]
assert.deepEqual(row.info,info)
const train={batch:crypto.randomUUID(),kind:'听写',events:[{key:row.id,day,ok:1,help:true,seconds:25}]}
await call('training',train);await call('training',train)
await call('training',{...train,kind:'听音选词'},409)
assert.equal((await cal()).tools[0].seconds,25)
assert.equal((await cal()).marks.at(-1).kind,'auto')
await call('mark',{day,on:false})
await call('training',{...train,batch:crypto.randomUUID()})
assert.equal((await cal()).off,true)
assert.equal((await cal()).marks.length,1)
await call('mark',{day,on:true})
assert.equal((await cal()).marks.at(-1).kind,'manual')
await call('word',{...row,action:'edit',meaning:'小猫'})
const rows=(await call('words')).rows
assert.deepEqual(rows[0].info,info)
const [score]=await call('ai/skills?id='+rows[0].id)
assert.equal(score.n,2);assert.equal(score.independent,0)
const del={action:'delete',rows,confirm:'删除2个单词'}
await call('word-batch',{...del,rows:[row,rows[1]]},409)
await call('word-batch',del)
assert.equal((await call('words')).summary.total,0)
assert.equal((await cal()).tools[0].seconds,50)
assert.equal((await call('ai/skills')).rows.length,0)
assert.equal(db.prepare('pragma foreign_key_check').all().length,0)
console.log('Calendar, vocabulary, training, permissions, idempotency and deletion passed')
