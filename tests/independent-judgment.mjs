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
const call=async(path,data)=>{
  const r=await worker.fetch(new Request('https://example.org/api/'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+env.TOKEN,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined}),env)
  const json=await r.json()
  assert.equal(r.status,200,path+' '+(json.error||''))
  return json
}
const uuid=()=>crypto.randomUUID()
const base=Math.floor(Date.now()/1000/86400)*86400-20*86400+4*3600
const dayFor=at=>new Date((at+28800)*1000).toISOString().slice(0,10)

await call('words',{words:[{word:'delta',meaning:'三角洲'},{word:'echo',meaning:'回声'}]})
let rows=(await call('folio?mode=fresh')).rows
const find=word=>rows.find(row=>row.word===word)
let delta=find('delta')
let echo=find('echo')
assert.ok(delta&&echo)

async function send(item,{kind='英选中',ability='meaning_en_zh',input,at,round=uuid(),extra={}}){
  const body={batch:uuid(),round,session:uuid(),events:[{id:item.id,rev:item.rev,base:item.tries,day:dayFor(at),kind,ability,input,seconds:3,at,study:false,...extra}]}
  const res=await call('folio',body)
  return {res,item:res.rows.find(row=>row.id===item.id),reason:res.reasons[0]}
}

let r=await send(delta,{kind:'初识',ability:null,input:'',at:base})
assert.equal(r.reason.reason,'first_exposure')
delta=r.item
assert.equal(delta.mastery,1)

r=await send(delta,{input:'wrong',at:base+10})
assert.equal(r.reason.reason,'incorrect')
delta=r.item
assert.equal(delta.abilities.meaning_en_zh.solo,0)

r=await send(delta,{input:'delta',at:base+20,extra:{retry:true}})
assert.equal(r.reason.reason,'corrected')
delta=r.item
assert.equal(delta.abilities.meaning_en_zh.solo,0)
assert.equal(delta.mastery,1)

// Same-day independent conditions can reach L2.
r=await send(delta,{input:'delta',at:base+200})
assert.equal(r.reason.reason,'independent_correct')
delta=r.item
assert.equal(delta.abilities.meaning_en_zh.solo,1)
assert.equal(delta.abilities.meaning_en_zh.solo_days,1)
assert.equal(delta.mastery,2)
assert.ok(delta.abilities.meaning_en_zh.due>=base+86400)

// A second same-day independent answer is still L2, not L3.
r=await send(delta,{input:'delta',at:base+420})
assert.equal(r.reason.reason,'independent_correct')
delta=r.item
assert.equal(delta.abilities.meaning_en_zh.streak,2)
assert.equal(delta.abilities.meaning_en_zh.solo_days,1)
assert.equal(delta.mastery,2)

// Only a later-day independent answer makes L3 stable.
r=await send(delta,{input:'delta',at:base+87000})
assert.equal(r.reason.reason,'independent_correct')
delta=r.item
assert.equal(delta.abilities.meaning_en_zh.solo_days,2)
assert.equal(delta.mastery,2) // reverse evidence missing

// Weak-entry answers are judged by the answer, not by the entry route.
r=await send(echo,{kind:'初识',ability:null,input:'',at:base+100000})
assert.equal(r.reason.reason,'first_exposure')
echo=r.item
r=await send(echo,{input:'wrong',at:base+100010})
assert.equal(r.reason.reason,'incorrect')
echo=r.item

// Immediate correction remains non-independent even if correct.
r=await send(echo,{input:'echo',at:base+100020,extra:{retry:true}})
assert.equal(r.reason.reason,'corrected')
echo=r.item
assert.equal(echo.abilities.meaning_en_zh.solo,0)

// Same-day weak practice too soon after the last attempt is not independent.
r=await send(echo,{input:'echo',at:base+100050,extra:{retry:false}})
assert.equal(r.reason.reason,'too_soon')
echo=r.item
assert.equal(echo.abilities.meaning_en_zh.solo,0)

// A later weak round can be independent because the answer conditions are real.
r=await send(echo,{input:'echo',at:base+100220,extra:{retry:false}})
assert.equal(r.reason.reason,'independent_correct')
echo=r.item
assert.equal(echo.abilities.meaning_en_zh.solo,1)
assert.equal(echo.mastery,2)

// Hint/guess still block independence regardless of route.
r=await send(echo,{input:'echo',at:base+100500,extra:{help:true,retry:false}})
assert.equal(r.reason.reason,'hinted')
echo=r.item
assert.equal(echo.abilities.meaning_en_zh.solo,1)

console.log('Independent judgment, L2 same-day, L3 cross-day and weak-entry checks passed')
