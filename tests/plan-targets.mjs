import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createHash, randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'

const worker=(await import('data:text/javascript;base64,'+readFileSync('api/_worker.js').toString('base64'))).default
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('database/init.sql','utf8'))
db.exec(readFileSync('database/upgrade-ai.sql','utf8'))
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
for(let i=0;i<100;i++){
  const word='target'+String.fromCharCode(97+Math.floor(i/26))+String.fromCharCode(97+i%26)
  db.prepare('INSERT INTO vocabulary(s,word,meaning,tries) VALUES(?,?,?,0)').run('en',word,'目标词'+i)
}
const legacy=await call('study/plan')
assert.equal(legacy.new.target,10)
assert.equal(legacy.new.scheduled,10)
const otherKey='other-user'
db.prepare('INSERT OR IGNORE INTO learner_settings_user(user_key,json) VALUES(?,?)').run(otherKey,JSON.stringify({dailyNew:50,dailyMinutes:25}))
for(const target of [0,5,10,20,50,100]){
  const saved=await call('study/plan',{dailyNew:target})
  assert.equal(saved.settings.dailyNew,target)
  const plan=await call('study/plan')
  assert.equal(plan.new.target,target, 'target '+target)
  assert.equal(plan.new.shortfall,0, 'shortfall '+target)
  assert.equal(plan.new.scheduled,target, 'scheduled '+target)
  assert.equal(plan.counts.new,target)
  if(target===0){
    assert.equal(plan.items.filter(x=>x.bucket==='new').length,0)
    assert.equal(plan.budget.newSeconds,0)
  }
  if(target===100){
    assert.ok(plan.budget.overBudget, '100 new words must report over budget')
    assert.ok(plan.budget.requiredMinutes>plan.budget.minutes)
  }
}
const key=createHash('sha256').update('learner:'+env.TOKEN).digest('hex')
db.prepare('UPDATE learner_settings SET json=? WHERE singleton=1').run(JSON.stringify({dailyNew:12,dailyMinutes:30}))
db.prepare('DELETE FROM learner_settings_user WHERE user_key=?').run(key)
const legacyKept=await call('study/plan')
assert.equal(legacyKept.new.target,12)
assert.equal(legacyKept.settings.dailyMinutes,30)
assert.equal(db.prepare('SELECT count(*) n FROM learner_settings_user WHERE user_key=?').get(key).n,1)
assert.equal(JSON.parse(db.prepare('SELECT json FROM learner_settings_user WHERE user_key=?').get(key).json).dailyNew,12)
assert.equal(JSON.parse(db.prepare('SELECT json FROM learner_settings_user WHERE user_key=?').get(otherKey).json).dailyNew,50)
console.log('Daily new targets 0/5/10/20/50/100 and per-user settings checks passed')
