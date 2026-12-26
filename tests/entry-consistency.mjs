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
const now=Math.floor(Date.now()/1000)
const dayFor=at=>new Date((at+28800)*1000).toISOString().slice(0,10)
await call('words',{words:[{word:'bridge',meaning:'桥'}]})
let rows=(await call('folio?mode=fresh')).rows
const word=rows.find(row=>row.word==='bridge')
assert.ok(word)

let result=await call('folio',{batch:uuid(),round:uuid(),session:uuid(),events:[{id:word.id,rev:word.rev,base:word.tries,day:dayFor(now-120),kind:'初识',entryType:'word',input:'',seconds:1,at:now-120,study:false}]})
assert.equal(result.reasons[0].reason,'first_exposure')
const tries=()=>db.prepare('SELECT tries FROM vocabulary WHERE id=?').get(word.id).tries
const eventCount=(source,solo)=>db.prepare('SELECT count(*) n FROM word_events WHERE word_id=? AND source=? AND solo=?').get(word.id,source,solo).n

const oldInput=triesNow=>{const n='bridge'.length,count=Math.ceil(n*.2);return Array.from({length:count},(_,i)=>(Math.floor(i*n/count)+triesNow)%n).sort((a,b)=>a-b).map(i=>'bridge'[i]).join('')}
const oldEvent=(triesNow,batch)=>call('practice',{batch,events:[{id:word.id,tries:triesNow,input:oldInput(triesNow),blind:true,help:false,guess:false,day:dayFor(now-100),seconds:4}]})
await oldEvent(tries(),uuid())
assert.equal(tries(),1)
await oldEvent(tries(),uuid())
assert.equal(tries(),2)
assert.equal(eventCount('legacy_practice',0),1)
assert.equal(eventCount('legacy_practice',1),1)
assert.equal(db.prepare("SELECT n,solo FROM word_ability WHERE word_id=? AND ability='spelling'").get(word.id).n,2)
assert.equal(db.prepare("SELECT n,solo FROM word_ability WHERE word_id=? AND ability='spelling'").get(word.id).solo,1)
assert.ok(db.prepare('SELECT last FROM word_path WHERE id=?').get(word.id).last>0)
const legacyState=JSON.parse(db.prepare('SELECT state FROM word_path WHERE id=?').get(word.id).state)
assert.equal(legacyState['拼写'].n,2)
assert.equal(legacyState['拼写'].weak,0)

rows=(await call('folio?mode=studied&size=10')).rows
const current=rows.find(row=>row.id===word.id)
assert.ok(current)
const spellingBefore=current.abilities.spelling
assert.equal(spellingBefore.solo,1)
result=await call('folio',{batch:uuid(),round:uuid(),session:uuid(),events:[{id:word.id,rev:current.rev,base:current.tries,day:dayFor(now),kind:'拼写',ability:'spelling',entryType:'word',input:'bridge',seconds:3,at:now,study:false,retry:false}]})
assert.ok(result.ok)
assert.equal(result.reasons[0].reason,'too_soon')
assert.equal(db.prepare("SELECT n,solo FROM word_ability WHERE word_id=? AND ability='spelling'").get(word.id).n,3)
assert.equal(db.prepare("SELECT n,solo FROM word_ability WHERE word_id=? AND ability='spelling'").get(word.id).solo,1)
assert.equal(eventCount('legacy_practice',1),1)
assert.equal(db.prepare("SELECT count(*) n FROM word_events WHERE word_id=? AND source='study'").get(word.id).n,2)
assert.equal(db.prepare('SELECT mastery FROM word_meta WHERE word_id=?').get(word.id).mastery,1)

console.log('Legacy practice and new folio entries share ability and event state')
