import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'

const worker=(await import('data:text/javascript;base64,'+readFileSync('api/_worker.js').toString('base64'))).default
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
const web=env.TOKEN
let ai
async function call(path,data,status=200,key=path.startsWith('ai/')?ai:web){
 const body=JSON.stringify(data)
 const r=await worker.fetch(new Request('https://example.org/api/'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body}),env)
 const json=await r.json();assert.equal(r.status,status,path+' '+(json.error||''));return json
}
const now=Math.floor(Date.now()/1000)
const dayFor=at=>new Date((at+28800)*1000).toISOString().slice(0,10)
const uuid=()=>crypto.randomUUID()
async function push(item,kind,input,extra={},opts={}){
 const at=opts.at??now-1,round=opts.round||uuid(),batch=opts.batch||uuid()
 return call('folio',{batch,round,events:[{id:item.id,rev:item.rev,base:item.tries,kind,day:dayFor(at),input,seconds:3,at,...extra}]},opts.status||200)
}

await call('ai/subjects',undefined,401,web)
ai=(await call('ai-key',{action:'generate'})).key
await call('ai/words',{words:[
 {word:'alpha',meaning:'阿尔法'},
 {word:'bravo',meaning:'布拉沃'},
 {word:'charlie',meaning:'查理'},
 {word:'delta',meaning:'德尔塔'}
]})
let rows=(await call('folio?mode=fresh')).rows
assert.equal(rows.length,4)

// 1. First exposure only records contact; same-round practice never becomes independent.
const alpha=rows.find(w=>w.word==='alpha')
let round1=uuid()
let r=await push(alpha,'初识','',{}, {round:round1,at:now-400})
assert.equal(r.reasons[0].reason,'first_exposure')
assert.equal(r.reasons[0].solo,0)
let item=r.rows[0]
assert.ok(item.met>1e9&&item.met<1e10,'met should be Unix seconds')
assert.equal(item.state['独立回忆'],undefined)

r=await push(item,'独立回忆','alpha',{study:true},{round:round1,at:now-300})
assert.equal(r.reasons[0].reason,'first_exposure')
assert.equal(r.reasons[0].solo,0)
item=r.rows[0]
assert.equal(item.state['独立回忆'].n,1)
assert.equal(item.state['独立回忆'].streak,0)

r=await push(item,'独立回忆','alpha',{study:true},{round:round1,at:now-290})
assert.equal(r.reasons[0].reason,'same_round')
assert.equal(r.reasons[0].solo,0)
item=r.rows[0]
assert.equal(item.state['独立回忆'].n,2)

// 2. A new pass after the minimum gap can be independent.
r=await push(item,'独立回忆','alpha',{},{round:uuid(),at:now-190})
assert.equal(r.reasons[0].reason,'independent_correct')
assert.equal(r.reasons[0].solo,1)
item=r.rows[0]
assert.equal(item.state['独立回忆'].streak,1)
assert.equal(item.recalls,1)

// 3. Guess/help/retry/wrong/skip have explicit reasons and never add solo.
r=await push(item,'独立回忆','alpha',{guess:true},{round:uuid(),at:now-150})
assert.equal(r.reasons[0].reason,'guessed');assert.equal(r.reasons[0].solo,0)
item=r.rows[0];assert.equal(item.state['独立回忆'].streak,0)

r=await push(item,'独立回忆','alpha',{help:true},{round:uuid(),at:now-130})
assert.equal(r.reasons[0].reason,'hinted');assert.equal(r.reasons[0].solo,0)
item=r.rows[0];assert.equal(item.state['独立回忆'].streak,0)

r=await push(item,'独立回忆','alpha',{retry:true},{round:uuid(),at:now-110})
assert.equal(r.reasons[0].reason,'corrected');assert.equal(r.reasons[0].solo,0)
item=r.rows[0];assert.equal(item.state['独立回忆'].streak,0)

r=await push(item,'独立回忆','wrong',{},{round:uuid(),at:now-90})
assert.equal(r.reasons[0].reason,'incorrect');assert.equal(r.reasons[0].solo,0)
item=r.rows[0];assert.equal(item.state['独立回忆'].streak,0)

r=await push(item,'独立回忆','',{skip:true},{round:uuid(),at:now-70})
assert.equal(r.reasons[0].reason,'skipped');assert.equal(r.reasons[0].solo,0)
item=r.rows[0]

// 4. First practice without an initial card is still first exposure, not solo.
const bravo=rows.find(w=>w.word==='bravo')
r=await push(bravo,'独立回忆','bravo',{},{round:uuid(),at:now-300})
assert.equal(r.reasons[0].reason,'first_exposure');assert.equal(r.reasons[0].solo,0)
let bravoItem=r.rows[0]
assert.equal(bravoItem.state['独立回忆'].streak,0)

r=await push(bravoItem,'独立回忆','bravo',{},{round:uuid(),at:now-100})
assert.equal(r.reasons[0].reason,'independent_correct');assert.equal(r.reasons[0].solo,1)

// 5. Different abilities are independent; one failure must not reset another.
const charlie=rows.find(w=>w.word==='charlie')
round1=uuid()
r=await push(charlie,'初识','',{}, {round:round1,at:now-400})
let ci=r.rows[0]
r=await push(ci,'词义认读','wrong',{}, {round:round1,at:now-300})
ci=r.rows[0]
assert.equal(ci.state['词义认读'].errors,1)
r=await push(ci,'拼写','charlie',{study:true}, {round:round1,at:now-290})
ci=r.rows[0]
assert.equal(ci.state['拼写'].errors,0)
assert.equal(ci.state['词义认读'].errors,1)
assert.equal(ci.state['拼写'].n,1)

// 6. A legacy state entry without due must not produce NaN.
const delta=rows.find(w=>w.word==='delta')
r=await push(delta,'初识','',{}, {round:uuid(),at:now-300})
let di=r.rows[0]
db.prepare('UPDATE word_path SET state=? WHERE id=?').run(JSON.stringify({独立回忆:{at:now-500,round:'legacy',streak:0,weak:0,n:1,errors:0}}),di.id)
r=await push(di,'独立回忆','delta',{}, {round:uuid(),at:now-100})
di=r.rows[0]
assert.equal(Number.isFinite(Number(di.due)),true)
assert.ok(Number(di.due)>0)

// 7. Duplicate batch is idempotent and does not double count.
const before=db.prepare('SELECT count(*) n FROM learning_batches').get().n
const batch=uuid(),round=uuid()
const first=await call('folio',{batch,round,events:[{id:item.id,rev:item.rev,base:item.tries,kind:'独立回忆',day:dayFor(now-50),input:'alpha',seconds:3,at:now-50}]})
const again=await call('folio',{batch,round,events:[{id:item.id,rev:item.rev,base:item.tries,kind:'独立回忆',day:dayFor(now-50),input:'alpha',seconds:3,at:now-50}]})
assert.equal(first.rows[0].state['独立回忆'].n,again.rows[0].state['独立回忆'].n)
assert.equal(db.prepare('SELECT count(*) n FROM learning_batches').get().n,before+1)

// 8. Solo audit exposes the reason distribution.
const audit=await call('solo-audit?days=7')
assert.ok(audit.total>=10)
assert.ok(audit.reasons.some(x=>x.reason==='first_exposure'))
assert.ok(audit.reasons.some(x=>x.reason==='same_round'))
assert.ok(audit.reasons.some(x=>x.reason==='independent_correct'))
assert.ok(audit.reasons.some(x=>x.reason==='guessed'))
assert.ok(audit.reasons.some(x=>x.reason==='hinted'))
assert.ok(audit.reasons.some(x=>x.reason==='corrected'))
assert.ok(audit.reasons.some(x=>x.reason==='incorrect'))
assert.ok(audit.reasons.some(x=>x.reason==='skipped'))
assert.ok(audit.words.total>=4)
assert.ok(Number.isFinite(Number(audit.path.minMet)))

console.log('Solo reason, first-exposure, same-round and idempotency checks passed')
