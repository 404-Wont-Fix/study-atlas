import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'

const worker=(await import('data:text/javascript;base64,'+readFileSync('api/_worker.js').toString('base64'))).default
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('database/init.sql','utf8'))
db.exec(readFileSync('database/upgrade-ai.sql','utf8'))
const env={TOKEN:'sy1_'+randomBytes(32).toString('hex'),AI_ENABLED:'true',AI_SECRET:'provider-test-secret-0123456789',AI:{run:async()=>({response:'{"sentence":"Alpha works.","translation":"Alpha 可用。"}',usage:{prompt_tokens:10,completion_tokens:5}})},DB:{
  prepare(sql){const st=db.prepare(sql);let args=[];return {bind(...a){args=a;return this},first(){return st.get(...args)},run(){return {meta:st.run(...args)}},all(){return {results:st.all(...args)}}}},
  batch(arr){db.exec('BEGIN');try{const rows=arr.map(a=>a.all());db.exec('COMMIT');return rows}catch(e){db.exec('ROLLBACK');throw e}}
}}
const call=async(path,data)=>{
  const r=await worker.fetch(new Request('https://example.org/api/'+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+env.TOKEN,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined}),env)
  const json=await r.json();return {status:r.status,json}
}
await call('ai-service/config',{enabled:true,model:'@cf/qwen/qwen3.8-27b'})
const reject=await call('ai-service/providers',{name:'Anthropic',kind:'anthropic',baseUrl:'https://api.anthropic.com',model:'claude',apiKey:'x'})
assert.equal(reject.status,400)
const created=await call('ai-service/providers',{name:'Mock Compatible',kind:'openai',baseUrl:'https://mock.example/v1',model:'mock-chat',apiKey:'sk-secret-value',inputNeuronsPerM:1000,outputNeuronsPerM:2000,params:{temperature:0.1}})
assert.equal(created.status,200,JSON.stringify(created.json))
const provider=created.json.provider
assert.equal(provider.hasKey,true)
assert.equal(JSON.stringify(provider).includes('sk-secret-value'),false)
assert.equal(JSON.stringify(provider).includes('api_key_cipher'),false)
const cipher=db.prepare('SELECT api_key_cipher FROM ai_providers WHERE id=?').get(provider.id).api_key_cipher
assert.equal(cipher.includes('sk-secret-value'),false)
assert.ok(cipher.startsWith('v1.'))
const list=await call('ai-service/providers')
assert.equal(list.json.providers.length,1)
assert.equal(list.json.providers[0].default,false)
let fetchCalls=0
const originalFetch=globalThis.fetch
globalThis.fetch=async (url,options)=>{
  fetchCalls++
  if(String(url).endsWith('/models'))return new Response(JSON.stringify({data:[{id:'mock-chat'},{id:'mock-chat-2'}]}),{status:200,headers:{'content-type':'application/json'}})
  if(String(url).endsWith('/chat/completions')){
    assert.equal(options.headers.Authorization,'Bearer sk-secret-value')
    return new Response(JSON.stringify({choices:[{message:{content:'{"sentence":"Alpha appears.","translation":"Alpha 出现。"}'}}],usage:{prompt_tokens:12,completion_tokens:6}}),{status:200,headers:{'content-type':'application/json'}})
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
  const task=await call('ai-service/task',{task:'example',input:{word:'alpha',meaning:'阿尔法'},requestId:'openai-1'})
  assert.equal(task.status,200,JSON.stringify(task.json))
  assert.equal(task.json.degraded,false)
  assert.equal(task.json.result.sentence,'Alpha appears.')
  assert.ok(fetchCalls>=3)
  const gemini=await call('ai-service/providers',{name:'Gemini reserved',kind:'gemini',baseUrl:'',model:'gemini-test'})
  assert.equal(gemini.status,200)
  const geminiTest=await call('ai-service/providers/test',{id:gemini.json.provider.id})
  assert.equal(geminiTest.json.reserved,true)
  await call('ai-service/providers/delete',{id:gemini.json.provider.id})
  await call('ai-service/providers/default',{id:''})
  const reset=await call('ai-service/status')
  assert.equal(reset.json.provider.id,'workers')
  await call('ai-service/providers/delete',{id:provider.id})
  assert.equal(db.prepare('SELECT count(*) n FROM ai_providers').get().n,0)
}finally{
  globalThis.fetch=originalFetch
}
console.log('AI provider registry, encryption, models, test, switch and reserved Gemini checks passed')
