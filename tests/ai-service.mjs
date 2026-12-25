import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {getAIStatus,runAITask} from '../backend/ai/service.js'

const worker=(await import('data:text/javascript;base64,'+readFileSync('api/_worker.js').toString('base64'))).default
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('database/init.sql','utf8'))
db.exec(readFileSync('database/upgrade-ai.sql','utf8'))
const good={response:JSON.stringify({sentence:'Alpha is the first letter.',translation:'Alpha 是第一个字母。'}),usage:{prompt_tokens:80,completion_tokens:40}}
let calls=0
const env={TOKEN:'sy1_'+randomBytes(32).toString('hex'),AI_ENABLED:'true',AI:{
  async run(){calls++; return good}
},DB:{
  prepare(sql){const st=db.prepare(sql);let args=[];return {bind(...a){args=a;return this},first(){return st.get(...args)},run(){return {meta:st.run(...args)}},all(){return {results:st.all(...args)}}}},
  batch(arr){db.exec('BEGIN');try{const rows=arr.map(a=>a.all());db.exec('COMMIT');return rows}catch(e){db.exec('ROLLBACK');throw e}}
}}
const call=async(path,data,token=env.TOKEN)=>{
  const r=await worker.fetch(new Request('https://example.org/api/'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined}),env)
  const json=await r.json();return {status:r.status,json}
}
const direct=(userKey,requestId,input='alpha',meaning='阿尔法')=>runAITask({db:env.DB,env,userKey,task:'example',input:{word:input,meaning},requestId,now:1798137600})

const disabled=await call('ai-service/status')
assert.equal(disabled.status,200)
assert.equal(disabled.json.enabled,false)
const config=await call('ai-service/config',{enabled:true,concurrency:1,userDailyNeurons:1500,appDailyNeurons:7000})
assert.equal(config.status,200,JSON.stringify(config.json))
const status=await call('ai-service/status')
assert.equal(status.json.enabled,true)
assert.equal(status.json.period,'2026-12-25')

const first=await call('ai-service/task',{task:'example',input:{word:'alpha',meaning:'阿尔法'},requestId:'smoke-1'})
assert.equal(first.status,200,JSON.stringify(first.json))
assert.equal(first.json.degraded,false)
assert.equal(first.json.result.sentence,'Alpha is the first letter.')
assert.equal(calls,1)
const cache=await call('ai-service/task',{task:'example',input:{word:'alpha',meaning:'阿尔法'},requestId:'smoke-2'})
assert.equal(cache.json.cached,true)
assert.equal(calls,1)

let releaseAI
env.AI.run=()=>new Promise(resolve=>{releaseAI=resolve})
const pending=direct('user-a','same-request','bravo','布拉沃')
await new Promise(r=>setTimeout(r,20))
const duplicate=await direct('user-a','same-request','bravo','布拉沃')
assert.equal(duplicate.degraded,true)
assert.equal(duplicate.reason,'duplicate_pending')
releaseAI({...good,response:JSON.stringify({sentence:'Alpha appears here.',translation:'Alpha 出现在这里。'})})
await pending

env.AI.run=async()=>good
const low=await call('ai-service/config',{userDailyNeurons:1})
assert.equal(low.status,200)
const budgeted=await call('ai-service/task',{task:'example',input:{word:'beta',meaning:'贝塔'},requestId:'budget-1'})
assert.equal(budgeted.status,200)
assert.equal(budgeted.json.degraded,true)
assert.ok(['budget_user','budget_app'].includes(budgeted.json.reason),budgeted.json)
await call('ai-service/config',{userDailyNeurons:1500})

let releaseConcurrent
env.AI.run=()=>new Promise(resolve=>{releaseConcurrent=resolve})
const concurrentA=direct('user-c','conc-a','xray','艾克斯')
await new Promise(r=>setTimeout(r,20))
const concurrentB=await direct('user-c','conc-b','yankee','扬基')
assert.equal(concurrentB.degraded,true)
assert.ok(['budget_app','budget_user'].includes(concurrentB.reason),concurrentB)
releaseConcurrent(good)
await concurrentA
env.AI.run=async()=>{throw Object.assign(new Error('upstream unavailable'),{code:'PROVIDER'})}
const failed=await call('ai-service/task',{task:'example',input:{word:'gamma',meaning:'伽马'},requestId:'fail-1'})
assert.equal(failed.status,200)
assert.equal(failed.json.degraded,true)
assert.equal(failed.json.reason,'provider_error')

env.AI.run=async()=>({response:'this is not json',usage:{prompt_tokens:10,completion_tokens:5}})
const invalid=await call('ai-service/task',{task:'example',input:{word:'delta',meaning:'德尔塔'},requestId:'invalid-1'})
assert.equal(invalid.json.degraded,true)
assert.equal(invalid.json.reason,'invalid_output')

env.AI.run=async()=>new Promise(()=>{})
await call('ai-service/config',{timeoutMs:1000})
const timed=await call('ai-service/task',{task:'example',input:{word:'echo',meaning:'回声'},requestId:'timeout-1'})
assert.equal(timed.json.degraded,true)
assert.equal(timed.json.reason,'timeout')
await call('ai-service/config',{timeoutMs:12000})

const adminToken='sy1_'+'e'.repeat(64)
const adminEnv={...env,AI_ADMIN_TOKEN:adminToken}
const adminConfig=await worker.fetch(new Request('https://example.org/api/ai-service/config',{method:'POST',headers:{Authorization:'Bearer '+adminToken,'Content-Type':'application/json'},body:JSON.stringify({enabled:false})}),adminEnv)
assert.equal(adminConfig.status,200)
await call('ai-service/config',{enabled:true})
const forbiddenEnv={...env,AI_ADMIN_TOKEN:'sy1_'+'f'.repeat(64)}
const forbidden=await worker.fetch(new Request('https://example.org/api/ai-service/config',{method:'POST',headers:{Authorization:'Bearer '+env.TOKEN,'Content-Type':'application/json'},body:JSON.stringify({enabled:false})}),forbiddenEnv)
assert.equal(forbidden.status,403)

const noAI=await worker.fetch(new Request('https://example.org/api/ai-service/status',{headers:{Authorization:'Bearer '+env.TOKEN}}),{...env,AI:undefined,AI_ENABLED:'false'})
assert.equal(noAI.status,200)
assert.equal((await noAI.json()).enabled,false)
const fallback=await worker.fetch(new Request('https://example.org/api/ai-service/task',{method:'POST',headers:{Authorization:'Bearer '+env.TOKEN,'Content-Type':'application/json'},body:JSON.stringify({task:'example',input:{word:'foxtrot',meaning:'福克斯'}})}),{...env,AI:undefined,AI_ENABLED:'false'})
assert.equal((await fallback.json()).degraded,true)

const statusA=await getAIStatus({db:env.DB,env,userKey:'user-a',now:1798137600})
const statusB=await getAIStatus({db:env.DB,env,userKey:'user-b',now:1798137600})
assert.ok(statusA.user.spent>0)
assert.equal(statusB.user.spent,0)
assert.equal(statusA.app.scope,'app')
const nextPeriod=await getAIStatus({db:env.DB,env,userKey:'user-a',now:1798224000})
assert.notEqual(nextPeriod.period,statusA.period)
assert.equal(nextPeriod.user.spent,0)
env.AI.run=async(model,payload)=>{const w=JSON.parse(payload.messages[1].content).word;return {response:JSON.stringify({sentence:w+' is here.',translation:'翻译'}),usage:{prompt_tokens:20,completion_tokens:10}}}
await call('ai-service/config',{maxCallsPerUser:1,maxCallsPerApp:200})
const oneCall=await direct('user-d','limit-1','zulu','祖鲁')
assert.equal(oneCall.degraded,false,JSON.stringify(oneCall))
const overLimit=await direct('user-d','limit-2','xenon','氙')
assert.equal(overLimit.degraded,true,JSON.stringify(overLimit))
assert.ok(['budget_user','budget_app'].includes(overLimit.reason),overLimit)
await call('ai-service/config',{maxCallsPerUser:30})
await call('ai-service/config',{appDailyNeurons:1,userDailyNeurons:1500,maxCallsPerUser:30,maxCallsPerApp:200})
env.AI.run=async(model,payload)=>{const w=JSON.parse(payload.messages[1].content).word;return {response:JSON.stringify({sentence:w+' is here.',translation:'翻译'}),usage:{prompt_tokens:20,completion_tokens:10}}}
const appBlocked=await direct('user-e','app-budget-1','apple','苹果')
assert.equal(appBlocked.degraded,true)
assert.equal(appBlocked.reason,'budget_app')
await call('ai-service/config',{appDailyNeurons:7000})
const usage=db.prepare('SELECT count(*) n,sum(neurons) nrn FROM ai_usage').get()
assert.ok(usage.n>=4)
assert.ok(usage.nrn>0)
const configRows=db.prepare('SELECT count(*) n FROM ai_config').get().n
assert.equal(configRows,1)
console.log('AI service mock checks passed: budget, cache, dedupe, timeout, invalid output, failure, permissions')
