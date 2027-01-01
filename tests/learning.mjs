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
const words=[{word:'student',meaning:'学生'},{word:'teacher',meaning:'老师'},{word:'desk',meaning:'桌子'}]
await call('ai/word',{action:'delete'},403)
await call('ai/practice',{},403)
for(let i=0;i<2;i++)assert.equal((await call('ai/words',{words})).rows.length,3)
assert.equal((await call('ai/words?q=student')).rows.length,1)
const deck=await call('words?mode=deck')
assert.equal(deck.summary.fresh,3)
const entry=deck.rows[0]
const events=[{id:entry.id,input:'sd',blind:false,tries:0},{id:entry.id,input:'te',blind:true,tries:1},{id:entry.id,input:'un',blind:true,tries:2}]
const data={batch:crypto.randomUUID(),events}
await call('practice',data);await call('practice',data)
await call('practice',{...data,batch:crypto.randomUUID()},409)
assert.equal((await call('ai/words')).rows[0].level,1)
await call('word',{action:'edit',...entry,tries:3,meaning:'学生，学员'})
const edited=(await call('words')).rows[0]
assert.equal(edited.tries,3)
await call('word',{action:'edit',...edited,word:'test'},400)
await call('word',{action:'delete',...edited,confirm:'bad'},409)
await call('word',{action:'delete',...edited,confirm:'student'})
await call('word',{action:'create',...words[0]})
const f={id:'q1',t:'fill',stem:'学生，老师',a:[['student','pupil'],['teacher']],why:'翻译',pts:2,tags:['词汇']}
const q=[f,{id:'q2',t:'single',stem:'选 A',a:['A'],o:{A:'甲',B:'乙'},why:'甲',pts:1,tags:['词汇']}]
const paper={p:'WORDS',s:'en',v:1,title:'混合',type:'练习',q}
const publish=(p,status)=>call('ai/publish',{schema:'1.0',papers:[p]},status)
await publish({...paper,q:[{...f,a:['oops']}]},422)
await publish(paper)
const safe=await call('paper?p=WORDS&v=1')
assert.equal(safe.q[0].blanks,2);assert.ok(!('a' in safe.q[0]))
const id=crypto.randomUUID()
const submit={id,p:'WORDS',schema:'1.0',v:1,seconds:11,times:[3,8],acts:[{i:0,at:2,k:'首次输入',m:0},{i:0,at:3,k:'输入',m:0},{i:1,at:6,k:'首次选择',m:0},{i:1,at:6,k:'草稿纸',m:4200},{i:1,at:9,k:'标记',m:0}],answers:[{id:'q1',x:[' PUPIL ','teacher'],c:'unmarked',flag:false},{id:'q2',x:['A'],c:'guessed',pair:['A','B'],flag:false}]}
await call('attempt',submit);await call('attempt',submit)
assert.equal(db.prepare('select count(*) n from response_clock').get().n,2)
assert.equal(db.prepare('select count(*) n from exam_actions').get().n,5)
const acts=await call('attempt-actions?id='+id)
assert.equal(acts.questions.length,2)
assert.equal(acts.questions[0].edits,2)
assert.equal(acts.questions[1].scratch,1)
assert.equal(acts.questions[1].scratchMs,4200)
assert.equal(acts.questions[1].flags,1)
assert.equal(acts.events.length,5)
assert.equal(acts.questions[0].firstAnswer,2)
assert.equal(acts.questions[1].firstAnswer,3)
assert.equal(acts.questions[1].firstAnswerAt,6)
await call('attempt',{...submit,acts:[{i:0,at:2,k:'选择',m:999999}]},400)
const seen=await call('insights')
assert.ok(Array.isArray(seen.pace)&&seen.pace.length>=2,'insights pace')
assert.equal(seen.quality.n,2)
assert.ok(seen.tags.some(x=>x.tag==='词汇'&&x.n===2),'insights tags')
assert.ok(seen.wrongOpts.length===0||Array.isArray(seen.wrongOpts))
assert.equal((await call('result?id='+id)).a.score,3)
assert.deepEqual((await call('ai/answers?id='+id+'&weak=1')).rows[0].pair,['A','B'])
await publish({...paper,v:2,reason:'订正',q:[{...f,a:[['student'],['teacher']]},q[1]]})
db.prepare('insert into regrade(id,revision,reason) values(?,2,?)').run(id,'订正')
assert.equal((await call('result?id='+id)).a.score,1)
let before=await call('subject-delete?s=en')
assert.equal(before.words,3)
await call('subject-delete',{s:'en',confirm:'英语',proof:before.proof})
for(const t of ['doubts','vocabulary'])assert.equal(db.prepare('select count(*) n from '+t).get().n,0)
await call('words',undefined,409)
assert.equal((await call('ai/subject',{name:'英语'})).s,'en')
console.log('Learning suite passed')


