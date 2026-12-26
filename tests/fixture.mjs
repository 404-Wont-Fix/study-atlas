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
const f={id:'q1',t:'fill',stem:'I am a ___. You are my ___. ',a:[['student','pupil'],['teacher']],why:'翻译',pts:2,tags:['词汇']}
const q=[f,{id:'q2',t:'single',stem:'Which sentence is correct?',a:['A'],o:{A:'They are friends.',B:'They is friends.'},why:'甲',pts:1,tags:['词汇']}]
const paper={p:'WORDS',s:'en',v:1,title:'英语 · 日常表达与句型',type:'练习',q}
const publish=(p,status)=>call('ai/publish',{schema:'1.0',papers:[p]},status)
await publish({...paper,q:[{...f,a:['oops']}]},422)
await publish(paper)
import http from 'node:http'
env.ORIGIN='https://study.test'
http.createServer(async(req,res)=>{
 let body=''
 for await(const c of req)body+=c
 const r=await w.fetch(new Request('https://api-study-atlas.pages.dev'+req.url,{method:req.method,headers:{...req.headers,'CF-Connecting-IP':'127.0.0.1',authorization:'Bearer '+web},body:body||undefined}),env)
 res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())
}).listen(+process.env.FIXTURE_PORT||8731,'127.0.0.1',()=>console.log('ready'))
