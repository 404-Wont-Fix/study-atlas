import {
  DEFAULT_ALLOWED_MODELS,
  DEFAULT_MODEL,
  actualNeurons,
  conservativeNeurons,
  estimateTokens,
  isPriced,
} from './models.js'
import {TASKS, buildMessages, cleanTaskInput, validateTaskResult} from './tasks.js'
import {chatProvider, listProviders, resolveProvider, sanitizeProvider} from './providers.js'

const DEFAULT_CONFIG = {
  enabled: false,
  model: DEFAULT_MODEL,
  allowedModels: DEFAULT_ALLOWED_MODELS,
  appDailyNeurons: 7000,
  concurrency: 2,
  maxOutputTokens: 600,
  maxInputChars: 4000,
  timeoutMs: 12000,
  cacheTtlDays: 14,
  cacheMaxEntries: 200,
  maxCallsPerApp: 200,
  tasks: ['example', 'translation', 'context', 'hint', 'report', 'story', 'scene'],
  defaultProviderId: '',
}

const encoder = new TextEncoder()
const hash = async value => {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(String(value)))
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('')
}
const number = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback
const utcDay = now => new Date(Number(now) * 1000).toISOString().slice(0, 10)
const json = (value, fallback = {}) => {
  try { return value ? JSON.parse(value) : fallback } catch { return fallback }
}
// Stable serialization keeps equivalent scene/story inputs on the same cache key.
// Arrays retain semantic order; object keys are sorted recursively.
function stable(value) {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']'
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + stable(value[k])).join(',') + '}'
  return JSON.stringify(value)
}
function cacheInput(task, clean) {
  if (task === 'story') {
    const {round, ...content} = clean
    return content
  }
  return clean
}

function first(db, sql, ...args) {
  return db.prepare(sql).bind(...args).first()
}
function run(db, sql, ...args) {
  return db.prepare(sql).bind(...args).run()
}

export async function loadAIConfig(db) {
  const row = await first(db, 'SELECT json FROM ai_config WHERE singleton=1')
  return {...DEFAULT_CONFIG, ...json(row?.json, {})}
}

export function isAIReady(env, config) {
  return !!(env?.AI_ENABLED === 'true' && config.enabled)
}

function budgetRow(db, scope, userKey, period) {
  return first(db, 'SELECT * FROM ai_budget WHERE scope=? AND user_key=? AND period=?', scope, userKey, period)
}

async function ensureBudgetView(db, scope, userKey, period, limit, concurrency, callLimit) {
  const row = await budgetRow(db, scope, userKey, period)
  if (row) return row
  return {scope, user_key: userKey, period, reserved: 0, spent: 0, calls: 0, in_flight: 0, limit_neurons: limit, concurrency, call_limit: callLimit}
}

async function costBudgetRow(db, providerId, period) {
  return first(db, 'SELECT * FROM ai_cost_budget WHERE provider_id=? AND period=?', providerId, period)
}

async function getCostBudget(db, provider, period, config) {
  const row = await costBudgetRow(db, provider.id, period)
  const limit = Number(provider.dailyCostLimit) || 0
  return {
    scope: 'provider',
    providerId: provider.id,
    currency: provider.currency,
    period,
    limitCost: limit,
    free: !!provider.freeConfirmed,
    reservedCost: Number(row?.reserved_cost) || 0,
    spentCost: Number(row?.spent_cost) || 0,
    calls: Number(row?.calls) || 0,
    inFlight: Number(row?.in_flight) || 0,
    remainingCost: limit > 0 ? Math.max(0, limit - (Number(row?.reserved_cost) || 0) - (Number(row?.spent_cost) || 0)) : (provider.freeConfirmed ? null : 0),
    callLimit: config.maxCallsPerApp,
  }
}

async function costUsageRow(db, providerId, period, currency, allPeriods = false) {
  const where = allPeriods ? 'provider_id=? AND currency=?' : 'provider_id=? AND currency=? AND period=?'
  const args = allPeriods ? [providerId,currency] : [providerId,currency,period]
  return first(db, `SELECT count(*) calls,coalesce(sum(input_tokens),0) input_tokens,coalesce(sum(output_tokens),0) output_tokens,
    coalesce(sum(cached_tokens),0) cached_tokens,coalesce(sum(cost),0) cost FROM ai_cost_usage WHERE ${where}`, ...args)
}

async function getCostUsage(db, provider, period) {
  const make = row => ({
    currency: provider.currency,
    calls: Number(row?.calls) || 0,
    inputTokens: Number(row?.input_tokens) || 0,
    outputTokens: Number(row?.output_tokens) || 0,
    cachedTokens: Number(row?.cached_tokens) || 0,
    cost: Number(row?.cost) || 0,
  })
  return {
    byCurrency:(await db.prepare("SELECT currency,sum(cost) cost,count(*) calls FROM ai_cost_usage WHERE provider_id=? GROUP BY currency").bind(provider.id).all()).results,
    period: {period, ...make(await costUsageRow(db, provider.id, period,provider.currency))},
    total: make(await costUsageRow(db, provider.id, period,provider.currency, true)),
  }
}

async function recover(db,now){
  await run(db,`UPDATE ai_leases SET state=CASE state WHEN 'held' THEN 'released' ELSE 'unknown' END,
    actual=CASE state WHEN 'held' THEN 0 ELSE amount END WHERE state IN ('held','sent') AND deadline<=?`,now)
  await run(db,`UPDATE ai_requests SET status='error',error='expired' WHERE status='pending' AND unixepoch(created)<? AND NOT EXISTS(SELECT 1 FROM ai_leases l WHERE l.request_key=ai_requests.request_key)`,now-300)
}

async function hold(db,key,p,period,amount,c,now,billing){
  if(billing==='neurons'){
    await run(db,`INSERT INTO ai_budget(scope,user_key,period,limit_neurons,concurrency,call_limit) VALUES('app','',?,?,?,?)
    ON CONFLICT(scope,user_key,period) DO UPDATE SET limit_neurons=excluded.limit_neurons,concurrency=excluded.concurrency,call_limit=excluded.call_limit`,period,c.appDailyNeurons,c.concurrency,c.maxCallsPerApp)
  }else{
    await run(db,`INSERT INTO ai_cost_budget(provider_id,period,currency,limit_cost) VALUES(?,?,?,?)
     ON CONFLICT(provider_id,period) DO UPDATE SET limit_cost=excluded.limit_cost,currency=excluded.currency WHERE calls=0 OR currency=excluded.currency`,p.id,period,p.currency,p.dailyCostLimit)
  }
  try{
    await run(db,"INSERT INTO ai_leases VALUES(?,?,?,?,?,?,'held',NULL)",key,p.id,period,billing==='neurons'?'NEURONS':p.currency,amount,now+180)
    return true
  }catch(e){if(/budget_app|budget_provider|currency changed/.test(e.message))return false;throw e}
}

function costFor(provider, {promptTokens, completionTokens, cachedTokens = 0}) {
  const input = Math.max(0, Number(promptTokens) || 0)
  const cached = Math.min(input, Math.max(0, Number(cachedTokens) || 0))
  const output = Math.max(0, Number(completionTokens) || 0)
  const inputPrice = Number(provider.inputPricePerM) || 0
  const cachedPrice = provider.cachedInputPricePerM === null || provider.cachedInputPricePerM === undefined ? inputPrice : Number(provider.cachedInputPricePerM) || 0
  const outputPrice = Number(provider.outputPricePerM) || 0
  return Math.max(0, ((input - cached) * inputPrice + cached * cachedPrice + output * outputPrice) / 1e6)
}

function cachedTokenCount(usage) {
  const value = usage?.cached_tokens ?? usage?.prompt_tokens_details?.cached_tokens ?? usage?.prompt_cache_hit_tokens
  return Math.max(0, Number(value) || 0)
}

function conservativeCost(provider, {inputTokens, maxOutputTokens}) {
  return Math.max(0, (Math.max(0, Number(inputTokens) || 0) * (Number(provider.inputPricePerM) || 0) + Math.max(0, Number(maxOutputTokens) || 0) * (Number(provider.outputPricePerM) || 0)) / 1e6)
}
function parseJSONResponse(raw) {
  const src=raw?.result??raw
  const value=src?.choices?.[0]?.message?.content??src?.response??src?.content??src
  if(typeof value!=='string')return value
  const text=value.slice(0,32000).replace(/<think>[\s\S]*?<\/think>/gi,'').trim()
  const candidates=[text,text.slice(text.indexOf('{'),text.lastIndexOf('}')+1)]
  for(const part of candidates){
    try{
      const parsed=JSON.parse(part)
      return typeof parsed==='string'?JSON.parse(parsed):parsed
    }catch{}
  }
  throw Object.assign(new Error('AI output is not valid JSON'),{code:'AI_INVALID_OUTPUT'})
}

async function callModel(env, config, payload, timeoutMs) {
  let timer
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('AI timeout'), {code: 'AI_TIMEOUT'})), timeoutMs)
  })
  try {
    return await Promise.race([env.AI.run(config.model, payload), timeout])
  } finally {
    clearTimeout(timer)
  }
}

function fallback(reason, extra = {}) {
  return {ok: true, degraded: true, cached: false, result: null, reason, ...extra}
}

async function getBudget(db, period, config) {
  const limit = config.appDailyNeurons
  const row = await ensureBudgetView(db, 'app', '', period, limit, config.concurrency, config.maxCallsPerApp)
  return {
    scope: 'app',
    period,
    limitNeurons: limit,
    reserved: Number(row.reserved) || 0,
    spent: Number(row.spent) || 0,
    calls: Number(row.calls) || 0,
    inFlight: Number(row.in_flight) || 0,
    callLimit: Number(row.call_limit) || config.maxCallsPerApp,
    remaining: Math.max(0, limit - (Number(row.reserved) || 0) - (Number(row.spent) || 0)),
  }
}

export async function getAIStatus({db, env, now = Math.floor(Date.now() / 1000)}) {
  const config = await loadAIConfig(db)
  const period = utcDay(now)
  await recover(db,now)
  const app = await getBudget(db, period, config)
  const providers = await listProviders(db, config.defaultProviderId)
  let provider = null
  let providerError = ''
  let providerBudget = null
  let providerUsage = null
  try {
    const active = await resolveProvider({db, env, config})
    provider = {id: active.id, name: active.name, kind: active.kind, model: active.model, billingType: active.billingType, currency: active.currency, pricingKnown: active.billingType === 'neurons' || active.inputPricePerM !== null && active.outputPricePerM !== null, freeConfirmed: !!active.freeConfirmed, dailyCostLimit: active.dailyCostLimit || 0}
    if (active.billingType === 'cost') {
      providerBudget = await getCostBudget(db, active, period, config)
      providerUsage = await getCostUsage(db, active, period)
    }
  } catch (error) {
    providerError = error.code || error.message
  }
  return {
    enabled: isAIReady(env, config) && !!provider,
    binding: !!env?.AI,
    envEnabled: env?.AI_ENABLED === 'true',
    model: provider?.model || config.model,
    provider,
    providerBudget,
    providerUsage,
    providers,
    providerError,
    allowedModels: config.allowedModels,
    tasks: config.tasks,
    period,
    app,
    limits: {maxOutputTokens: config.maxOutputTokens, timeoutMs: config.timeoutMs, cacheTtlDays: config.cacheTtlDays},
  }
}

export async function updateAIConfig({db, env, data}) {
  const prev = await loadAIConfig(db)
  const next = {...prev}
  const allowed = ['enabled', 'model', 'allowedModels', 'appDailyNeurons', 'concurrency', 'maxOutputTokens', 'maxInputChars', 'timeoutMs', 'cacheTtlDays', 'cacheMaxEntries', 'maxCallsPerApp', 'tasks']
  for (const key of allowed) if (Object.hasOwn(data, key)) next[key] = data[key]
  delete next.userDailyNeurons
  delete next.maxCallsPerUser
  if (typeof next.enabled !== 'boolean' || !Array.isArray(next.allowedModels) || !Array.isArray(next.tasks)) throw Object.assign(new Error('AI 配置格式有误'), {status: 400})
  if (!next.allowedModels.every(model => isPriced(model)) || !isPriced(next.model) || !next.allowedModels.includes(next.model)) throw Object.assign(new Error('模型未授权或无法核算'), {status: 400})
  if (next.tasks.some(task => !TASKS[task])) throw Object.assign(new Error('AI 任务未授权'), {status: 400})
  if (!Number.isInteger(next.appDailyNeurons) || next.appDailyNeurons < 0 || next.appDailyNeurons > 10000) throw Object.assign(new Error('应用预算需为 0–10000 Neurons'), {status: 400})
  if (!Number.isInteger(next.concurrency) || next.concurrency < 1 || next.concurrency > 10) throw Object.assign(new Error('并发需为 1–10'), {status: 400})
  if (!Number.isInteger(next.maxOutputTokens) || next.maxOutputTokens < 64 || next.maxOutputTokens > 1000) throw Object.assign(new Error('最大输出需为 64–1000 tokens'), {status: 400})
  if (!Number.isInteger(next.maxInputChars) || next.maxInputChars < 200 || next.maxInputChars > 10000) throw Object.assign(new Error('输入上限需为 200–10000 字符'), {status: 400})
  if (!Number.isInteger(next.timeoutMs) || next.timeoutMs < 1000 || next.timeoutMs > 20000) throw Object.assign(new Error('超时需为 1000–20000ms'), {status: 400})
  if (!Number.isInteger(next.cacheTtlDays) || next.cacheTtlDays < 1 || next.cacheTtlDays > 90) throw Object.assign(new Error('缓存 TTL 需为 1–90 天'), {status: 400})
  if (!Number.isInteger(next.cacheMaxEntries) || next.cacheMaxEntries < 10 || next.cacheMaxEntries > 1000) throw Object.assign(new Error('缓存数量需为 10–1000'), {status: 400})
  if (!Number.isInteger(next.maxCallsPerApp) || next.maxCallsPerApp < 0 || next.maxCallsPerApp > 1000) throw Object.assign(new Error('应用每日调用数需为 0–1000'), {status: 400})
  if (next.enabled && !isAIReady(env, next)) throw Object.assign(new Error('AI_ENABLED 未开启'), {status: 409})
  if (next.enabled) {
    try { await resolveProvider({db, env, config: next}) } catch (error) { throw Object.assign(new Error(error.message || '默认 AI 服务不可用'), {status: 409}) }
  }
  await run(db, 'INSERT INTO ai_config(singleton,json) VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET json=excluded.json,updated=CURRENT_TIMESTAMP', JSON.stringify(next))
  return next
}

export async function runAITask({db, env, task, input, requestId = '', now = Math.floor(Date.now() / 1000)}) {
  const config = await loadAIConfig(db)
  if (!TASKS[task] || !config.tasks.includes(task)) throw Object.assign(new Error('不支持此 AI 任务'), {status: 400, code: 'AI_TASK'})
  const clean = cleanTaskInput(task, input)
  if (JSON.stringify(clean).length > config.maxInputChars) throw Object.assign(new Error('AI 输入过长'), {status: 400, code: 'AI_INPUT'})
  if (!isAIReady(env, config)) return fallback('disabled')
  let provider
  try { provider = await resolveProvider({db, env, config}) } catch (error) {
    const reason = error.code === 'AI_GEMINI_RESERVED' ? 'provider_reserved' : error.code === 'AI_PRICE_UNKNOWN' ? 'price_unknown' : error.code === 'AI_PRICE_LIMIT' ? 'price_limit' : 'provider_error'
    return fallback(reason, {providerError: error.code || error.message})
  }
  await recover(db,now)
  const model = provider.model
  const prompt = buildMessages(task, clean, config)
  // Do not include a random round/request id: a new request with the same
  // approved learning context must hit the same cache entry.
  const cacheJSON = stable(cacheInput(task, clean))
  const inputJSON = stable(clean)
  const cacheKey = await hash([task, provider.id, model, TASKS[task].version, cacheJSON].join('\n'))
  const cached = await first(db, 'SELECT result_json,expires FROM ai_cache WHERE cache_key=?', cacheKey)
  if (cached && Number(cached.expires) > now) {
    await run(db, 'UPDATE ai_cache SET hits=hits+1 WHERE cache_key=?', cacheKey)
    return {ok: true, degraded: false, cached: true, result: json(cached.result_json, null), model}
  }

  const safeRequestId = typeof requestId === 'string' && /^[A-Za-z0-9._:-]{1,96}$/.test(requestId)
    ? requestId
    : await hash('auto|owner|' + task + '|' + cacheKey)
  const requestKey = await hash(['request', 'owner', provider.id, model, task, safeRequestId, cacheKey].join('|'))
  const existing = await first(db, 'SELECT * FROM ai_requests WHERE request_key=?', requestKey)
  if (existing) {
    if (existing.status === 'success' && existing.result_json && Number(existing.expires) > now) return {ok: true, degraded: false, cached: true, result: json(existing.result_json, null), model}
    if (existing.status === 'pending') return fallback('duplicate_pending')
    return fallback(existing.error || 'duplicate_error')
  }
  const inserted = await run(db, "INSERT OR IGNORE INTO ai_requests(request_key,user_key,task,status,model,expires) VALUES(?,?,?,'pending',?,?)", requestKey, 'owner', task, model, now + Math.max(3600, config.cacheTtlDays * 86400))
  if (Number(inserted.meta?.changes) !== 1) return fallback('duplicate_pending')

  const inputTokens = estimateTokens(prompt.messages.map(x => x.content).join('\n')) + estimateTokens(inputJSON)
  const billing = provider.billingType === 'cost' ? 'cost' : 'neurons'
  const reserve = billing === 'neurons'
    ? conservativeNeurons(model, {inputTokens, maxOutputTokens: prompt.max_tokens})
    : conservativeCost(provider, {inputTokens, maxOutputTokens: prompt.max_tokens})
  if (reserve === null || (billing === 'neurons' && !reserve)) {
    await run(db, "UPDATE ai_requests SET status='error',error='unpriceable',updated=CURRENT_TIMESTAMP WHERE request_key=?", requestKey)
    return fallback('unpriceable')
  }
  const period = utcDay(now)
  const budgetOk=await hold(db,requestKey,provider,period,reserve,config,now,billing)
  if (!budgetOk) {
    const error = billing === 'neurons' ? 'app_budget' : 'provider_budget'
    await run(db, "UPDATE ai_requests SET status='error',error=?,updated=CURRENT_TIMESTAMP WHERE request_key=?", error, requestKey)
    return fallback(billing === 'neurons' ? 'budget_app' : 'budget_provider')
  }

  const sent=await run(db,"UPDATE ai_leases SET state='sent' WHERE request_key=? AND state='held'",requestKey)
  if(!sent.meta.changes)return fallback('lease_expired')
  let raw
  let usage = null
  let status = 'success'
  let actual = reserve
  let result = null
  let reason = '',detail=''
  try {
    raw = await chatProvider({env, provider, messages: prompt.messages, maxTokens: prompt.max_tokens, timeoutMs: config.timeoutMs, params: provider.params})
    usage = raw?.usage || raw?.result?.usage || null
    if (usage && Number.isFinite(Number(usage.prompt_tokens)) && Number.isFinite(Number(usage.completion_tokens))) {
      actual = billing === 'neurons'
        ? (actualNeurons(model, {promptTokens: usage.prompt_tokens, completionTokens: usage.completion_tokens}) || reserve)
        : costFor(provider, {promptTokens: usage.prompt_tokens, completionTokens: usage.completion_tokens, cachedTokens: cachedTokenCount(usage)})
      if (billing === 'neurons' && !actual) actual = reserve
    }
    const parsed = parseJSONResponse(raw)
    result = validateTaskResult(task, clean, parsed)
  } catch (error) {
    status = 'error'
    reason = error?.code === 'AI_TIMEOUT' || error?.name === 'TimeoutError' ? 'timeout' : (error?.code === 'AI_INVALID_OUTPUT' ? 'invalid_output' : 'provider_error')
    if(reason==='invalid_output')detail=error.message.includes('目标词')?'missing_word':error.message.includes('JSON')?'format':'fields'
    result = null
  }

  const writes=[]
  const add=(sql,...args)=>writes.push(db.prepare(sql).bind(...args))
  add("UPDATE ai_leases SET state='settled',actual=? WHERE request_key=? AND state='sent'",actual,requestKey)
  add("UPDATE ai_requests SET status=?,result_json=?,error=?,spent=?,updated=CURRENT_TIMESTAMP WHERE request_key=?", status, result ? JSON.stringify(result) : null, detail?'invalid_output_'+detail:reason || null, actual, requestKey)
  if (billing === 'neurons') {
    add('INSERT INTO ai_usage(request_key,user_key,task,model,period,input_tokens,output_tokens,neurons,status) VALUES(?,?,?,?,?,?,?,?,?)', requestKey, 'owner', task, model, period, Number(usage?.prompt_tokens) || inputTokens, Number(usage?.completion_tokens) || 0, actual, status)
  } else {
    add('INSERT INTO ai_cost_usage(request_key,provider_id,task,currency,period,input_tokens,output_tokens,cached_tokens,input_price_per_m,output_price_per_m,cached_input_price_per_m,cost,status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)', requestKey, provider.id, task, provider.currency, period, Number(usage?.prompt_tokens) || inputTokens, Number(usage?.completion_tokens) || 0, cachedTokenCount(usage), provider.inputPricePerM, provider.outputPricePerM, provider.cachedInputPricePerM, actual, status)
  }

  await db.batch(writes)
  if (status === 'success') {
    const ttl = Math.max(1, Number(config.cacheTtlDays) || 14) * 86400
    await run(db, `INSERT INTO ai_cache(cache_key,task,model,prompt_version,result_json,expires) VALUES(?,?,?,?,?,?)
      ON CONFLICT(cache_key) DO UPDATE SET result_json=excluded.result_json,expires=excluded.expires`, cacheKey, task, model, TASKS[task].version, JSON.stringify(result), now + ttl)
    await run(db, 'DELETE FROM ai_cache WHERE expires<=?', now)
    await run(db, 'DELETE FROM ai_cache WHERE cache_key IN (SELECT cache_key FROM ai_cache ORDER BY created DESC LIMIT -1 OFFSET ?)', Math.max(10, Number(config.cacheMaxEntries) || 200))
    return {ok: true, degraded: false, cached: false, result, model, usage: {prompt_tokens: Number(usage?.prompt_tokens) || inputTokens, completion_tokens: Number(usage?.completion_tokens) || 0, ...(billing === 'neurons' ? {neurons: actual} : {cost: actual, currency: provider.currency})}, billingType: billing, provider: {id: provider.id, kind: provider.kind, model}}
  }
  return fallback(reason || 'provider_error', {detail,estimated:!usage,usage: billing === 'neurons' ? {neurons: actual} : {cost: actual, currency: provider.currency}, billingType: billing})
}
