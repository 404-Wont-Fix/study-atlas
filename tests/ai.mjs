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
assert.equal((await call('ai/check')).version,'1.0')
assert.ok((await call('ai/subjects')).rows.length)
await call('home',undefined,401,ai)
for(const endpoint of ['erase','attempt','rotate','ai-key'])await call('ai/'+endpoint,{},403)
const {s}=await call('ai/subject',{name:'摄影'})
await call('ai/subject',{s,name:'胶片',goal:2,rules:'基础',progress:'第一节'})
assert.equal((await call('ai/context?s='+s)).name,'胶片')
const q=Array.from({length:32},(_,i)=>({id:'i'+i,t:'single',pts:1,stem:'第 '+(i+1)+' 题，快门速度影响什么？',o:{A:'曝光时间',B:'焦距'},a:['A'],why:'快门控制曝光时长。',tags:['快门 '+i]}))
const papers=Array.from({length:2},(_,i)=>({p:'P-'+i,v:1,s,title:'练习 '+(i+1),type:'综合',q}))
const batch={schema:'1.0',papers}
for(let i=0;i<2;i++)assert.equal((await call('ai/publish',batch)).papers.length,2)
await call('ai/publish',{...batch,papers:[{...papers[0],title:'冲突'}]},409)
await call('ai/publish',{...batch,papers:[{...papers[1],p:'new'},{...papers[0],p:'bad',title:''}]},422)
assert.equal((await call('ai/papers?s='+s)).rows.length,2)
assert.equal((await call('ai/paper?p=P-0')).next,10)
assert.equal((await call('home')).papers.length,2)
const id=crypto.randomUUID()
await call('attempt',{id,schema:'1.0',p:'P-0',v:1,seconds:135,answers:q.map((x,i)=>({id:x.id,x:[i%3?'B':'A'],flag:false,c:i%4?'unmarked':'guessed'}))})
assert.equal((await call('ai/attempts?p=P-0')).rows[0].id,id)
assert.equal((await call('ai/answers?id='+id)).next,30)
assert.equal((await call('ai/answers?id='+id+'&offset=30')).rows.length,2)
const a=(await call('ai/answers?id='+id+'&detail=1&i=0')).rows[0]
assert.equal(a.question.stem,q[0].stem);assert.deepEqual(a.chosen,['A'])
await call('ai/category',{s,k:'快门 1',category:'曝光'})
assert.equal((await call('ai/shelf?section=errors&s='+s)).rows.length,5)
assert.equal((await call('ai/report?s='+s)).totals.runs,1)
await call('ai/publish',{schema:'1.0',papers:[{...papers[0],v:2,reason:'解析订正'}]})
await call('ai/regrade',{id,revision:2,reason:'解析订正'},400)
assert.equal((await call('ai/regrade',{id,revision:2,reason:'解析订正',confirm:true})).revision,2)
const old=ai
ai=(await call('ai-key',{action:'generate'})).key
await call('ai/check',undefined,401,old)
web=(await call('rotate',{})).key
await call('ai-key',{action:'revoke'})
await call('ai/check',undefined,401)
console.log('AI API integration checks passed')

// Only the owner may delete. A stale preview must never erase newer learning data.
db.exec(readFileSync('tests/fixtures/migrations/upgrade-delete.sql','utf8'))
ai=(await call('ai-key',{action:'generate'})).key
await call('ai/subject-delete?s='+s,undefined,403)
await call('ai/subject-delete',{},403)
const preview=await call('subject-delete?s='+s)
assert.equal(preview.papers,2)
assert.equal(preview.versions,3)
assert.equal(preview.submissions,1)
assert.equal(preview.points,32)
await call('subject-delete',{s,proof:preview.proof,confirm:'错误'},409)
await call('category',{s,k:'快门 1',category:'测试'})
await call('subject-delete',{s,proof:preview.proof,confirm:preview.name},409)
assert.equal((await call('home')).papers.length,2)
const fresh=await call('subject-delete?s='+s)
const remaining=db.prepare('SELECT count(*) n FROM subjects').get().n
await call('subject-delete',{s,proof:fresh.proof,confirm:fresh.name})
assert.equal((await call('home')).subjects.length,remaining-1)
for(const table of ['papers','attempts','responses','corrections','points','erase_request'])assert.equal(db.prepare('SELECT count(*) n FROM '+table).get().n,0,table)
const empty=await call('subject-delete?s=ds')
await call('subject-delete',{s:'ds',proof:empty.proof,confirm:empty.name})
assert.equal(db.prepare('pragma foreign_key_check').all().length,0)
console.log('Deletion checks passed')
