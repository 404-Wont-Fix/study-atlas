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
import {remoteUsage,emit,emitExamPace,emitStudyAbilities,emitExamSummary,emitAI,emitGame} from '../backend/learning/analytics.js'
import {reviewAbility,newAbilityCard} from '../backend/learning/scheduler.js'
import {getAIStatus} from '../backend/ai/service.js'
env.ANALYTICS_ENABLED='true'
env.ANALYTICS={writeDataPoint(){throw Error('offline')}}
await call('words',{words:[{word:'cup',meaning:'杯子'}]})
const w=(await call('words')).rows[0]
const event={id:w.id,rev:w.rev,base:w.tries,kind:'初识',seconds:1,input:'',actionId:uuid(),at:Math.floor(Date.now()/1000),day:dayFor(Math.floor(Date.now()/1000))}
const body={session,round:uuid(),batch:uuid(),events:[event]}
const first=(await call('folio',body)).rows[0]
await call('folio',body)
await call('folio',{...body,batch:uuid(),events:[{...event,rev:first.rev,base:first.tries}]},409)
assert.equal(db.prepare('SELECT count(*) n FROM word_events').get().n,1)
assert.equal(db.prepare('SELECT count(*) n FROM study_events').get().n,1)
assert.equal(db.prepare('SELECT count(*) n FROM study_receipt').get().n,1)
assert.equal((await call('folio')).newDone,1)
assert.equal((await call('study/plan')).new.done,1)
const game={session,id:uuid(),game:'choice',word:w.id,ok:true,assisted:false,seconds:3}
await call('game-attempt',game);await call('game-attempt',game)
assert.equal((await call('learning-report')).games[0].n,1)
assert.equal(db.prepare('SELECT count(*) n FROM word_events').get().n,1)
await call('study/verify-example',{wordId:w.id,sentence:'I like the cup.',translation:'我喜欢这个杯子。'})
assert.equal((await call('study/plan')).items.find(i=>i.ability==='context').row.verifiedContext.sentence,'I like the cup.')
const events=[]
emit({ANALYTICS_ENABLED:'true',ANALYTICS:{writeDataPoint:v=>events.push(v)}},'study',3,2,42)
assert.deepEqual(events[0].doubles,[3,2,42])
const paced=[]
emitExamPace({ANALYTICS_ENABLED:'true',ANALYTICS:{writeDataPoint:v=>paced.push(v)}},{s:'ds',questions:[{t:'single',pts:1},{t:'fill',pts:2}],answers:[{c:'unmarked',earned:1,seconds:5},{c:'guessed',earned:0,seconds:9}]})
assert.equal(paced.length,2)
assert.deepEqual(paced.find(x=>x.blobs[2]==='single').doubles,[1,1,5,1,1,0,0])
// v3/v4/v5/v6: every point must carry a version blob so releases stay comparable.
const pool=[]
const sink={ANALYTICS_ENABLED:'true',ANALYTICS:{writeDataPoint:v=>pool.push(v)}}
emit(sink,'study',3,2,42)
emitStudyAbilities(sink,[
 {ability:'context',ok:1,solo:1,seconds:10,retry:0},
 {ability:'spelling',ok:0,solo:0,seconds:4,retry:1}
],[{},{help:true,guess:true}])
emitExamSummary(sink,{s:'math',score:86,total:110,questions:69,doubts:2,seconds:7200})
emitAI(sink,{task:'example',model:'fixture',outcome:'ok',ms:1200})
emitGame(sink,{game:'choice',ok:true,assisted:false,seconds:3})
const byTag=v=>pool.filter(p=>p.blobs[0]===v)
assert.ok(pool.every(p=>typeof p.blobs[2]==='string'&&p.blobs[2].length>0),'缺少版本标签')
assert.deepEqual(byTag('v3').find(p=>p.blobs[1]==='context').doubles,[1,1,1,10,0,0,0])
assert.deepEqual(byTag('v3').find(p=>p.blobs[1]==='spelling').doubles,[1,0,0,4,1,1,1])
assert.deepEqual(byTag('v3').map(p=>p.indexes[0]).sort(),['context','spelling'])
assert.deepEqual(byTag('v4')[0].doubles,[1,86,110,69,2,7200])
assert.deepEqual(byTag('v4')[0].indexes,['math'])
assert.deepEqual(byTag('v5')[0].blobs.slice(0,2),['v5','example'])
assert.equal(byTag('v5')[0].blobs[3],'ok')
assert.deepEqual(byTag('v5')[0].doubles,[1,1200])
assert.deepEqual(byTag('v6')[0].indexes,['choice'])
assert.deepEqual(byTag('v6')[0].doubles,[1,1,0,3])
assert.equal((await remoteUsage({},7)).status,'disabled')
const original=globalThis.fetch
try{
 let calls=0,tries=0,redirects=[]
 globalThis.fetch=async(_url,init)=>{calls++;redirects.push(init?.redirect);return Response.json({data:[{kind:'study',events:'3'}]})}
 const cfg={ANALYTICS_READ:'true',AE_ACCOUNT:'a'.repeat(32),AE_STAGE:'qa',AE_DATASET:'atlas_qa_v1',AE_TOKEN:'fixture'}
  for(let i=0;i<2;i++)assert.equal((await remoteUsage(cfg,7)).rows[0].events,3)
   assert.equal(calls,7)
  // Workers 只接受 follow/manual；error 会直接抛 "Invalid redirect value"。
  assert.deepEqual([...new Set(redirects)],['manual'])
  assert.equal((await remoteUsage({...cfg,AE_STAGE:'prod'},7)).status,'unconfigured')
  // 失败结果不缓存：重试必须真的重新查询，并给出可读原因。
  tries=0
  globalThis.fetch=async()=>{tries++;return new Response('denied',{status:403})}
  const denied=await remoteUsage(cfg,28)
  assert.equal(denied.status,'unavailable')
  assert.equal(denied.reason,'denied')
  await remoteUsage(cfg,28)
  assert.equal(tries,14)
 }finally{globalThis.fetch=original}
const now=Math.floor(Date.now()/1000)
const period=new Date().toISOString().slice(0,10)
db.prepare("INSERT INTO ai_budget(scope,period,limit_neurons,concurrency) VALUES('app',?,7000,3)").run(period)
for(const state of ['held','sent']){
 db.prepare("INSERT INTO ai_requests(request_key,user_key,task,status,model) VALUES(?,'owner','example','pending','fixture')").run(state)
 db.prepare("INSERT INTO ai_leases VALUES(?,'w',?,'NEURONS',50,?,?,NULL)").run(state,period,now-1,state)
}
for(let i=0;i<2;i++){
 const result=await getAIStatus({db:env.DB,env,now})
 assert.equal(result.app.spent,50);assert.equal(result.app.reserved,0);assert.equal(result.app.inFlight,0)
}
assert.equal(db.prepare("SELECT count(*) n FROM ai_requests WHERE status='pending'").get().n,0)
async function next(desiredRetention){
 let row=await newAbilityCard('meaning_en_zh',base,'a')
 for(let i=1;i<=6;i++)row={...row,...await reviewAbility('meaning_en_zh',row,{at:base+i*86400,desiredRetention,solo:true,ok:true,durationMs:16000,cardKey:'a'})}
 return row.due
}
assert.ok(await next(.96)<await next(.82))
console.log('Contracts: dedupe, isolation, plan, AE, lease recovery, retention OK')
const focus=await call('study/plan?focus=review')
assert.equal(focus.new.scheduled,0)
assert.equal(focus.settings.dailyNew,10)
assert.equal(focus.reviewFirst,true)
