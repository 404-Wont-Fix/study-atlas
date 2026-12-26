import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'

const worker=(await import('data:text/javascript;base64,'+readFileSync('api/_worker.js').toString('base64'))).default
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('database/init.sql','utf8'))
db.exec(readFileSync('tests/fixtures/migrations/upgrade-ai.sql','utf8'))
const env={TOKEN:'sy1_'+randomBytes(32).toString('hex'),AI_ENABLED:'true',AI_SECRET:'provider-test-secret-0123456789',AI:{run:async()=>({response:'{"sentence":"Alpha works.","translation":"Alpha 可用。"}',usage:{prompt_tokens:10,completion_tokens:5}})},DB:{
  prepare(sql){const st=db.prepare(sql);let args=[];return {bind(...a){args=a;return this},first(){return st.get(...args)},run(){return {meta:st.run(...args)}},all(){return {results:st.all(...args)}}}},
  batch(arr){db.exec('BEGIN');try{const rows=arr.map(a=>a.all());db.exec('COMMIT');return rows}catch(e){db.exec('ROLLBACK');throw e}}
}}
const call=async(path,data)=>{
  const r=await worker.fetch(new Request('https://example.org/api/'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+env.TOKEN,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined}),env)
  const json=await r.json();return {status:r.status,json}
}
const task=async(requestId,word)=>call('ai-service/task',{task:'example',input:{word,meaning:word+' 释义'},requestId})
const close=(a,b)=>Math.abs(Number(a)-Number(b))<1e-9
await call('ai-service/config',{enabled:true,model:'@cf/qwen/qwen3.8-27b'})

const reject=await call('ai-service/providers',{name:'Anthropic',kind:'anthropic',baseUrl:'https://api.anthropic.com',model:'claude',apiKey:'x'})
assert.equal(reject.status,400)
for(const baseUrl of ['https://127.0.0.1/v1','https://localhost/v1','https://[::1]/v1','https://192.168.1.5/v1','https://10.0.0.2/v1','https://169.254.169.254/latest','https://2130706433/v1']){
  const bad=await call('ai-service/providers',{name:'Bad Base',kind:'openai',baseUrl,model:'m',apiKey:'k'})
  assert.equal(bad.status,400,baseUrl+' '+JSON.stringify(bad.json))
  assert.ok(/本机|内网|保留/.test(bad.json.error),bad.json.error)
}

const paid={kind:'openai',baseUrl:'https://mock.example/v1',model:'mock-chat',apiKey:'sk-secret-value',currency:'USD',inputPricePerM:1000,outputPricePerM:2000,cachedInputPricePerM:500,dailyCostLimit:10,freeConfirmed:false,params:{temperature:0.1}}
const created=await call('ai-service/providers',{name:'Mock Compatible',...paid})
assert.equal(created.status,200,JSON.stringify(created.json))
const provider=created.json.provider
assert.equal(provider.hasKey,true)
assert.equal(provider.pricingLabel,'configured')
assert.equal(provider.pricingKnown,true)
assert.equal(provider.currency,'USD')
assert.equal(provider.inputPricePerM,1000)
assert.equal(provider.outputPricePerM,2000)
assert.equal(provider.cachedInputPricePerM,500)
assert.equal(provider.dailyCostLimit,10)
assert.equal(provider.freeConfirmed,false)
assert.equal(JSON.stringify(provider).includes('sk-secret-value'),false)
assert.equal(JSON.stringify(provider).includes('api_key_cipher'),false)
const cipher=db.prepare('SELECT api_key_cipher FROM ai_providers WHERE id=?').get(provider.id).api_key_cipher
assert.equal(cipher.includes('sk-secret-value'),false)
assert.ok(cipher.startsWith('v1.'))
const list=await call('ai-service/providers')
assert.equal(list.json.providers.length,1)
assert.equal(list.json.providers[0].default,false)
const ownerRotated=await call('rotate',{})
assert.ok(ownerRotated.json.key&&ownerRotated.json.key.startsWith('sy1_'))
env.TOKEN=ownerRotated.json.key
const listAfterOwnerRotate=await call('ai-service/providers')
assert.equal(listAfterOwnerRotate.json.providers.length,1)
assert.equal(listAfterOwnerRotate.json.providers[0].id,provider.id)

let fetchCalls=0
let mode='ok'
const chatKeys=[]
const originalFetch=globalThis.fetch
globalThis.fetch=async (url,options={})=>{
  fetchCalls++
  if(String(url).endsWith('/models')){
    if(mode==='redirect')return new Response(null,{status:302,headers:{location:'https://evil.example/v1/models'}})
    return new Response(JSON.stringify({data:[{id:'mock-chat'},{id:'mock-chat-2'}]}),{status:200,headers:{'content-type':'application/json'}})
  }
  if(String(url).endsWith('/chat/completions')){
    chatKeys.push(options.headers.Authorization)
    if(mode==='throw')throw new Error('network down')
    const word=JSON.parse(JSON.parse(options.body).messages[1].content).word
    return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({sentence:word+' appears.',translation:word+' 出现。'})}}],usage:{prompt_tokens:12,completion_tokens:6,prompt_tokens_details:{cached_tokens:4}}}),{status:200,headers:{'content-type':'application/json'}})
  }
  throw new Error('unexpected fetch '+url)
}
try{
  const models=await call('ai-service/providers/models?id='+provider.id)
  assert.equal(models.status,200)
  assert.deepEqual(models.json.models,['mock-chat','mock-chat-2'])
  const test=await call('ai-service/providers/test',{id:provider.id})
  assert.equal(test.status,200)
  assert.equal(test.json.ok,true)
  const switched=await call('ai-service/providers/default',{id:provider.id})
  assert.equal(switched.status,200)
  const status=await call('ai-service/status')
  assert.equal(status.json.provider.id,provider.id)
  assert.equal(status.json.provider.kind,'openai')
  assert.equal(status.json.provider.billingType,'cost')
  assert.equal(status.json.provider.pricingKnown,true)
  assert.equal(status.json.providerBudget.providerId,provider.id)
  assert.equal(status.json.providerBudget.currency,'USD')
  assert.equal(status.json.providerBudget.limitCost,10)

  const first=await task('cost-1','alpha')
  assert.equal(first.status,200,JSON.stringify(first.json))
  assert.equal(first.json.degraded,false)
  assert.equal(first.json.billingType,'cost')
  assert.equal(first.json.usage.currency,'USD')
  assert.equal(first.json.usage.neurons,undefined)
  assert.ok(close(first.json.usage.cost,0.022),JSON.stringify(first.json.usage))
  assert.deepEqual(chatKeys,['Bearer sk-secret-value'])
  const usageA=db.prepare('SELECT * FROM ai_cost_usage WHERE request_key IN (SELECT request_key FROM ai_requests WHERE model=?)').get(provider.model)
  assert.equal(usageA.cached_tokens,4)
  assert.ok(close(usageA.cost,0.022))
  assert.equal(db.prepare('SELECT count(*) n FROM ai_usage').get().n,0)
  const budgetA=db.prepare('SELECT * FROM ai_cost_budget WHERE provider_id=?').get(provider.id)
  assert.ok(budgetA.spent_cost>0)
  assert.ok(budgetA.spent_cost<=10)
  assert.equal(budgetA.in_flight,0)
  const statusUsed=await call('ai-service/status')
  assert.equal(statusUsed.json.providerUsage.period.calls,1)
  assert.equal(statusUsed.json.providerUsage.period.inputTokens,12)
  assert.equal(statusUsed.json.providerUsage.period.outputTokens,6)
  assert.equal(statusUsed.json.providerUsage.period.cachedTokens,4)
  assert.ok(close(statusUsed.json.providerUsage.period.cost,0.022))
  assert.equal(statusUsed.json.providerUsage.period.currency,'USD')
  assert.equal(statusUsed.json.providerUsage.total.calls,1)

  const locked=await call('ai-service/providers',{name:'Mock Compatible',...paid,id:provider.id,currency:'EUR'})
  assert.equal(locked.status,409)
  await call('ai-service/config',{maxCallsPerApp:1})
  assert.equal((await task('blocked-budget','golf')).json.reason,'budget_provider')
  await call('ai-service/config',{maxCallsPerApp:200})
  const rotated=await call('ai-service/providers',{name:'Mock Compatible',...paid,id:provider.id,apiKey:'sk-rotated-value'})
  assert.equal(rotated.status,200,JSON.stringify(rotated.json))
  const cipher2=db.prepare('SELECT api_key_cipher FROM ai_providers WHERE id=?').get(provider.id).api_key_cipher
  assert.notEqual(cipher2,cipher)
  assert.equal(cipher2.includes('sk-rotated-value'),false)
  assert.ok(cipher2.startsWith('v1.'))
  const second=await task('cost-2','bravo')
  assert.equal(second.json.degraded,false,JSON.stringify(second.json))
  assert.equal(chatKeys.at(-1),'Bearer sk-rotated-value')
  const aSpentBeforeFree=db.prepare('SELECT spent_cost FROM ai_cost_budget WHERE provider_id=?').get(provider.id).spent_cost

  const free=await call('ai-service/providers',{name:'Free B',kind:'openai',baseUrl:'https://free.example/v1',model:'mock-free',apiKey:'sk-free-value',currency:'CNY',inputPricePerM:0,outputPricePerM:0,cachedInputPricePerM:0,dailyCostLimit:0,freeConfirmed:true})
  assert.equal(free.status,200,JSON.stringify(free.json))
  assert.equal(free.json.provider.pricingLabel,'free')
  assert.equal(free.json.provider.currency,'CNY')
  const freeId=free.json.provider.id
  const switchFree=await call('ai-service/providers/default',{id:freeId})
  assert.equal(switchFree.status,200)
  const statusFree=await call('ai-service/status')
  assert.equal(statusFree.json.providerBudget.providerId,freeId)
  assert.equal(statusFree.json.providerBudget.limitCost,0)
  assert.equal(statusFree.json.providerBudget.currency,'CNY')
  assert.equal(statusFree.json.providerBudget.free,true)
  assert.equal(statusFree.json.providerBudget.remainingCost,null)
  const freeTask=await task('free-1','charlie')
  assert.equal(freeTask.json.degraded,false,JSON.stringify(freeTask.json))
  assert.equal(freeTask.json.billingType,'cost')
  assert.equal(freeTask.json.usage.cost,0)
  assert.equal(freeTask.json.usage.currency,'CNY')
  assert.equal(db.prepare('SELECT spent_cost FROM ai_cost_budget WHERE provider_id=?').get(freeId).spent_cost,0)
  assert.ok(close(db.prepare('SELECT spent_cost FROM ai_cost_budget WHERE provider_id=?').get(provider.id).spent_cost,aSpentBeforeFree))
  assert.equal(db.prepare('SELECT count(*) n FROM ai_cost_usage WHERE provider_id=?').get(freeId).n,1)
  assert.equal(db.prepare('SELECT count(*) n FROM ai_cost_usage WHERE provider_id=?').get(provider.id).n,2)
  const statusFreeUsed=await call('ai-service/status')
  assert.equal(statusFreeUsed.json.providerUsage.period.calls,1)
  assert.equal(statusFreeUsed.json.providerUsage.period.cost,0)
  assert.equal(statusFreeUsed.json.providerUsage.period.currency,'CNY')

  const unconfirmedZero=await call('ai-service/providers',{name:'Free B',kind:'openai',baseUrl:'https://free.example/v1',model:'mock-free',currency:'CNY',inputPricePerM:0,outputPricePerM:0,cachedInputPricePerM:0,dailyCostLimit:0,freeConfirmed:false,id:freeId})
  assert.equal(unconfirmedZero.status,200,JSON.stringify(unconfirmedZero.json))
  assert.equal(unconfirmedZero.json.provider.pricingLabel,'unconfirmed')
  const limitStatus=await call('ai-service/status')
  assert.equal(limitStatus.json.providerError,'AI_PRICE_LIMIT')
  const limitTask=await task('limit-1','bravo')
  assert.equal(limitTask.json.degraded,true)
  assert.equal(limitTask.json.reason,'price_limit')
  assert.equal(db.prepare('SELECT count(*) n FROM ai_cost_usage WHERE provider_id=?').get(freeId).n,1)

  const unconfirmed=await call('ai-service/providers',{name:'Zero No Confirm',kind:'openai',baseUrl:'https://zero.example/v1',model:'mock-zero',apiKey:'sk-zero',currency:'USD',inputPricePerM:0,outputPricePerM:0,dailyCostLimit:0,freeConfirmed:false})
  assert.equal(unconfirmed.status,200,JSON.stringify(unconfirmed.json))
  const blockedFree=await call('ai-service/providers/default',{id:unconfirmed.json.provider.id})
  assert.equal(blockedFree.status,409)
  assert.ok(blockedFree.json.error.includes('费用上限'),blockedFree.json.error)
  await call('ai-service/providers/delete',{id:unconfirmed.json.provider.id})

  const paidNoLimit=await call('ai-service/providers',{name:'Paid No Limit',kind:'openai',baseUrl:'https://paid.example/v1',model:'mock-paid',apiKey:'sk-paid',currency:'CNY',inputPricePerM:1,outputPricePerM:2,dailyCostLimit:0,freeConfirmed:false})
  assert.equal(paidNoLimit.status,200,JSON.stringify(paidNoLimit.json))
  const blockedPaid=await call('ai-service/providers/default',{id:paidNoLimit.json.provider.id})
  assert.equal(blockedPaid.status,409)
  assert.ok(blockedPaid.json.error.includes('费用上限'),blockedPaid.json.error)
  await call('ai-service/providers/delete',{id:paidNoLimit.json.provider.id})

  const unknown=await call('ai-service/providers',{name:'Unknown Price',kind:'openai',baseUrl:'https://unknown.example/v1',model:'mock-unknown',apiKey:'sk-unknown',currency:'CNY',dailyCostLimit:10})
  assert.equal(unknown.status,200,JSON.stringify(unknown.json))
  assert.equal(unknown.json.provider.pricingLabel,'unknown')
  assert.equal(unknown.json.provider.pricingKnown,false)
  const blockedUnknown=await call('ai-service/providers/default',{id:unknown.json.provider.id})
  assert.equal(blockedUnknown.status,409)
  assert.ok(blockedUnknown.json.error.includes('价格未知'),blockedUnknown.json.error)
  await call('ai-service/providers/delete',{id:unknown.json.provider.id})

  const cleared=await call('ai-service/providers',{name:'Free B',kind:'openai',baseUrl:'https://free.example/v1',model:'mock-free',currency:'CNY',dailyCostLimit:0,freeConfirmed:false,id:freeId})
  assert.equal(cleared.status,200,JSON.stringify(cleared.json))
  assert.equal(cleared.json.provider.pricingLabel,'unknown')
  const unknownStatus=await call('ai-service/status')
  assert.equal(unknownStatus.json.providerError,'AI_PRICE_UNKNOWN')
  assert.equal(unknownStatus.json.enabled,false)
  assert.equal(unknownStatus.json.providerUsage,null)
  const unknownTask=await task('unknown-1','delta')
  assert.equal(unknownTask.status,200)
  assert.equal(unknownTask.json.degraded,true)
  assert.equal(unknownTask.json.reason,'price_unknown')
  assert.equal(db.prepare('SELECT count(*) n FROM ai_cost_usage WHERE provider_id=?').get(freeId).n,1)
  const restored=await call('ai-service/providers',{name:'Free B',kind:'openai',baseUrl:'https://free.example/v1',model:'mock-free',currency:'CNY',inputPricePerM:0,outputPricePerM:0,cachedInputPricePerM:0,dailyCostLimit:0,freeConfirmed:true,id:freeId})
  assert.equal(restored.json.provider.pricingLabel,'free')

  await call('ai-service/providers/default',{id:provider.id})
  mode='throw'
  const failed=await task('error-1','echo')
  assert.equal(failed.status,200)
  assert.equal(failed.json.degraded,true)
  assert.equal(failed.json.reason,'provider_error')
  mode='redirect'
  const redirected=await call('ai-service/providers/models?id='+provider.id)
  assert.equal(redirected.status,502,JSON.stringify(redirected.json))
  assert.ok(redirected.json.error.includes('重定向'),redirected.json.error)
  mode='ok'

  const workersRow=await call('ai-service/providers',{name:'Workers Extra',kind:'workers',model:'@cf/qwen/qwen3.8-27b'})
  assert.equal(workersRow.status,200,JSON.stringify(workersRow.json))
  assert.equal(workersRow.json.provider.pricingLabel,'neurons')
  assert.equal(workersRow.json.provider.pricingKnown,true)
  assert.equal(workersRow.json.provider.currency,'NEURONS')
  assert.equal(workersRow.json.provider.billingType,'neurons')
  await call('ai-service/providers/delete',{id:workersRow.json.provider.id})

  await call('ai-service/providers/default',{id:''})
  const reset=await call('ai-service/status')
  assert.equal(reset.json.provider.id,'workers')
  assert.equal(reset.json.provider.billingType,'neurons')
  assert.equal(reset.json.providerBudget,null)
  assert.equal(reset.json.providerUsage,null)
  await call('ai-service/providers/delete',{id:provider.id})
  await call('ai-service/providers/delete',{id:freeId})
  assert.equal(db.prepare('SELECT count(*) n FROM ai_providers').get().n,0)
  assert.ok(fetchCalls>=3)
}finally{
  globalThis.fetch=originalFetch
}
console.log('AI provider registry, cost budgets, free/unknown pricing, key rotation, SSRF and redirect checks passed')
assert.equal(db.prepare("SELECT count(*) n FROM ai_leases WHERE state IN ('held','sent')").get().n,0)
