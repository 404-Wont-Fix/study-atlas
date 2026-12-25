import {decryptSecret, encryptSecret} from './crypto.js'
import {DEFAULT_ALLOWED_MODELS, isPriced, priceFor} from './models.js'

export const PROVIDER_KINDS = ['workers', 'openai', 'gemini']
const PARAM_KEYS = ['temperature', 'top_p', 'top_k', 'presence_penalty', 'frequency_penalty', 'max_tokens']
const object = value => value && typeof value === 'object' && !Array.isArray(value)
const fail = (message, status = 400, code = 'AI_PROVIDER') => Object.assign(new Error(message), {status, code})

function first(db, sql, ...args) {
  return db.prepare(sql).bind(...args).first()
}
function run(db, sql, ...args) {
  return db.prepare(sql).bind(...args).run()
}
const json = (value, fallback = {}) => {
  try { return value ? JSON.parse(value) : fallback } catch { return fallback }
}

export function providerKey(id) {
  return 'provider:' + id
}

export function sanitizeProvider(row, defaultProviderId = '') {
  if (!row) return null
  const workers = row.kind === 'workers'
  const priced = row.input_price_per_m !== null && row.input_price_per_m !== undefined && row.output_price_per_m !== null && row.output_price_per_m !== undefined
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    baseUrl: row.base_url || '',
    model: row.model,
    hasKey: !!row.api_key_cipher,
    maskedKey: row.api_key_cipher ? '••••••••' : '',
    params: json(row.params, {}),
    billingType: workers ? 'neurons' : 'cost',
    currency: workers ? 'NEURONS' : row.currency || 'USD',
    inputPricePerM: row.input_price_per_m === null || row.input_price_per_m === undefined ? null : Number(row.input_price_per_m),
    outputPricePerM: row.output_price_per_m === null || row.output_price_per_m === undefined ? null : Number(row.output_price_per_m),
    cachedInputPricePerM: row.cached_input_price_per_m === null || row.cached_input_price_per_m === undefined ? null : Number(row.cached_input_price_per_m),
    pricingKnown: workers || priced,
    pricingLabel: workers ? 'neurons' : (!priced ? 'unknown' : (Number(row.input_price_per_m) === 0 && Number(row.output_price_per_m) === 0 ? (Number(row.free_confirmed) ? 'free' : 'unconfirmed') : 'configured')),
    dailyCostLimit: Number(row.daily_cost_limit) || 0,
    freeConfirmed: !!Number(row.free_confirmed),
    enabled: !!Number(row.enabled),
    default: row.id === defaultProviderId,
  }
}

export async function listProviders(db, defaultProviderId = '') {
  const rows = await db.prepare('SELECT * FROM ai_providers ORDER BY updated DESC,id').all()
  return (rows.results || []).map(row => sanitizeProvider(row, defaultProviderId))
}

function unsafeIpv4(host) {
  const parts = host.split('.').map(Number)
  if (parts.length !== 4 || parts.some(part => !Number.isInteger(part) || part < 0 || part > 255)) return true
  const [a, b, c] = parts
  if (a === 0 || a === 10 || a === 127) return true
  if (a === 169 && b === 254) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true
  if (a === 192 && b === 88 && c === 99) return true
  if (a === 198 && (b === 18 || b === 19)) return true
  if (a === 198 && b === 51 && c === 100) return true
  if (a === 203 && b === 0 && c === 113) return true
  if (a >= 224) return true
  return false
}

function unsafeIpv6(host) {
  const text = host.toLowerCase().replace(/%.*$/, '')
  if (text.startsWith('::') || text.includes(':ffff:')) return true
  const first = parseInt(text.split(':')[0], 16)
  if (!Number.isInteger(first) || first < 0x2000 || first > 0x3fff) return true
  if (text.startsWith('2001:db8:')) return true
  return false
}

function unsafeHost(hostname) {
  const host = String(hostname || '').replace(/\.$/, '').toLowerCase()
  if (!host) return true
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.home.arpa')) return true
  if (host.startsWith('[') && host.endsWith(']')) return unsafeIpv6(host.slice(1, -1))
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return unsafeIpv4(host)
  return false
}

function validateBase(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  let url
  try { url = new URL(text) } catch { throw fail('Base URL 无效') }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw fail('Base URL 必须是 HTTPS 且不能包含凭证、查询或片段')
  if (unsafeHost(url.hostname)) throw fail('Base URL 不能指向本机、内网或保留地址', 400, 'AI_PROVIDER_URL')
  return text.replace(/\/+$/, '')
}

function cleanParams(value) {
  if (value === undefined) return {}
  if (!object(value) || JSON.stringify(value).length > 2000) throw fail('模型参数格式有误')
  const out = {}
  for (const key of PARAM_KEYS) {
    if (!Object.hasOwn(value, key)) continue
    const n = Number(value[key])
    if (!Number.isFinite(n)) throw fail('模型参数必须是数字')
    if (key === 'temperature' && (n < 0 || n > 2)) throw fail('temperature 需在 0–2')
    if (key === 'top_p' && (n < 0 || n > 1)) throw fail('top_p 需在 0–1')
    if (key === 'top_k' && (n < 1 || n > 200)) throw fail('top_k 需在 1–200')
    if (key === 'max_tokens' && (n < 1 || n > 1000)) throw fail('max_tokens 需在 1–1000')
    out[key] = n
  }
  return out
}

export async function saveProvider({db, env, data}) {
  const kind = String(data.kind || '')
  if (!PROVIDER_KINDS.includes(kind)) throw fail('仅支持 Workers AI、OpenAI Compatible 和预留 Gemini；不支持 Anthropic 原生协议')
  const name = String(data.name || '').trim()
  if (!name || name.length > 60) throw fail('服务商名称需为 1–60 字符')
  const model = String(data.model || '').trim()
  if (!model || model.length > 120 || /[\s"'<>]/.test(model)) throw fail('模型 ID 无效')
  if (kind === 'workers' && !isPriced(model)) throw fail('Workers 模型未授权或无法核算')
  if (kind === 'openai' && !model) throw fail('请填写模型 ID')
  const baseUrl = kind === 'workers' ? '' : validateBase(data.baseUrl)
  if (kind === 'openai' && !baseUrl) throw fail('OpenAI Compatible 必须填写 Base URL（通常以 /v1 结尾）')
  const params = cleanParams(data.params)
  const currency = String(data.currency || 'USD').toUpperCase()
  if (!['USD','CNY','EUR','JPY','HKD'].includes(currency)) throw fail('币种仅支持 USD、CNY、EUR、JPY、HKD')
  const price = key => data[key] === undefined || data[key] === null || data[key] === '' ? null : Number(data[key])
  const input = price('inputPricePerM'), output = price('outputPricePerM'), cached = price('cachedInputPricePerM')
  if ([input, output, cached].some(value => value !== null && (!Number.isFinite(value) || value < 0 || value > 1e9))) throw fail('单价需为 0–1,000,000,000 / 百万 tokens')
  if ((input === null) !== (output === null)) throw fail('输入和输出单价必须同时填写或同时留空')
  const freeConfirmed = !!data.freeConfirmed
  if (freeConfirmed && (input === null || input !== 0 || output !== 0 || (cached !== null && cached !== 0))) throw fail('只有输入、输出、缓存单价都为 0 时才能确认免费接口')
  const dailyCostLimit = data.dailyCostLimit === undefined ? 0 : Number(data.dailyCostLimit)
  if (!Number.isFinite(dailyCostLimit) || dailyCostLimit < 0 || dailyCostLimit > 1e9) throw fail('每日费用上限需为 0–1,000,000,000')
  const enabled = data.enabled === undefined ? true : !!data.enabled
  let id = data.id ? String(data.id) : crypto.randomUUID().replaceAll('-', '').slice(0, 24)
  if (!/^[a-z0-9]{8,32}$/.test(id)) throw fail('服务商 ID 无效')
  const old = data.id ? await first(db, 'SELECT * FROM ai_providers WHERE id=?', id) : null
  if (data.id && !old) throw fail('服务商不存在', 404)
  if(old && old.currency!==currency && await first(db,"SELECT 1 FROM ai_cost_budget WHERE provider_id=? AND (in_flight>0 OR (period=date('now') AND calls>0))",id))throw fail('当日已有调用或待结算请求，无法更换币种',409)
  let cipher = old?.api_key_cipher || null
  if (kind === 'openai' && Object.hasOwn(data, 'apiKey')) {
    const key = String(data.apiKey || '').trim()
    if (key) cipher = await encryptSecret(key, env.AI_SECRET)
    else if (!old) throw fail('OpenAI Compatible 必须填写 API Key')
  }
  if (kind === 'openai' && !cipher) throw fail('OpenAI Compatible 必须填写 API Key')
  if (kind === 'workers') cipher = null
  await run(db, `INSERT INTO ai_providers(id,name,kind,base_url,model,api_key_cipher,params,currency,input_price_per_m,output_price_per_m,cached_input_price_per_m,daily_cost_limit,free_confirmed,enabled,updated)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,kind=excluded.kind,base_url=excluded.base_url,model=excluded.model,api_key_cipher=excluded.api_key_cipher,params=excluded.params,currency=excluded.currency,input_price_per_m=excluded.input_price_per_m,output_price_per_m=excluded.output_price_per_m,cached_input_price_per_m=excluded.cached_input_price_per_m,daily_cost_limit=excluded.daily_cost_limit,free_confirmed=excluded.free_confirmed,enabled=excluded.enabled,updated=CURRENT_TIMESTAMP`,
    id, name, kind, baseUrl, model, cipher, JSON.stringify(params), currency, input, output, cached, dailyCostLimit, freeConfirmed ? 1 : 0, enabled ? 1 : 0)
  const row = await first(db, 'SELECT * FROM ai_providers WHERE id=?', id)
  return sanitizeProvider(row)
}

export async function deleteProvider(db, id) {
  const row = await first(db, 'SELECT * FROM ai_providers WHERE id=?', id)
  if (!row) throw fail('服务商不存在', 404)
  await run(db, 'DELETE FROM ai_providers WHERE id=?', id)
  const config = await first(db, 'SELECT json FROM ai_config WHERE singleton=1')
  const current = json(config?.json, {})
  if (current.defaultProviderId !== id) return {id}
  const next = {...current, defaultProviderId: ''}
  await run(db, 'INSERT INTO ai_config(singleton,json) VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET json=excluded.json,updated=CURRENT_TIMESTAMP', JSON.stringify(next))
  return {id}
}

export async function recordProvider(db, id) {
  const row = await first(db, 'SELECT * FROM ai_providers WHERE id=?', id)
  if (!row) throw fail('服务商不存在', 404)
  return row
}

export async function resolveProvider({db, env, config}) {
  const id = config.defaultProviderId
  if (id) {
    const row = await recordProvider(db, id)
    if (!Number(row.enabled)) throw fail('默认服务商已停用', 409, 'AI_PROVIDER_DISABLED')
    return providerFromRow(row, env)
  }
  if (!env?.AI) throw fail('没有 Workers AI Binding', 503, 'AI_BINDING')
  if (!isPriced(config.model)) throw fail('Workers 模型未授权或无法核算', 503, 'AI_MODEL')
  return {
    id: 'workers',
    name: 'Cloudflare Workers AI',
    kind: 'workers',
    model: config.model,
    baseUrl: '',
    apiKey: '',
    params: {},
    billingType: 'neurons',
    currency: 'NEURONS',
    inputNeuronsPerM: priceFor(config.model).input,
    outputNeuronsPerM: priceFor(config.model).output,
    enabled: true,
  }
}

async function providerFromRow(row, env, {requirePricing = true} = {}) {
  if (row.kind === 'gemini') throw fail('Gemini 原生协议已预留，当前未启用', 503, 'AI_GEMINI_RESERVED')
  if (row.kind === 'workers') {
    if (!env?.AI) throw fail('没有 Workers AI Binding', 503, 'AI_BINDING')
    if (!isPriced(row.model)) throw fail('Workers 模型未授权或无法核算', 503, 'AI_MODEL')
    return {
      id: row.id, name: row.name, kind: 'workers', model: row.model, baseUrl: '', apiKey: '', params: json(row.params, {}),
      billingType: 'neurons', currency: 'NEURONS', inputNeuronsPerM: priceFor(row.model).input, outputNeuronsPerM: priceFor(row.model).output, enabled: true,
    }
  }
  if (!row.api_key_cipher) throw fail('服务商缺少 API Key', 409, 'AI_KEY')
  const apiKey = await decryptSecret(row.api_key_cipher, env.AI_SECRET)
  const inputPricePerM = row.input_price_per_m === null || row.input_price_per_m === undefined ? null : Number(row.input_price_per_m)
  const outputPricePerM = row.output_price_per_m === null || row.output_price_per_m === undefined ? null : Number(row.output_price_per_m)
  const cachedInputPricePerM = row.cached_input_price_per_m === null || row.cached_input_price_per_m === undefined ? null : Number(row.cached_input_price_per_m)
  const freeConfirmed = !!Number(row.free_confirmed)
  const dailyCostLimit = Number(row.daily_cost_limit) || 0
  if (requirePricing && (inputPricePerM === null || outputPricePerM === null)) throw fail('服务商价格未知，禁止付费调用', 409, 'AI_PRICE_UNKNOWN')
  if (requirePricing && !freeConfirmed && dailyCostLimit <= 0) throw fail('服务商每日费用上限为 0，禁止付费调用', 409, 'AI_PRICE_LIMIT')
  return {
    id: row.id, name: row.name, kind: 'openai', model: row.model, baseUrl: row.base_url, apiKey, params: json(row.params, {}),
    billingType: 'cost', currency: row.currency || 'USD', inputPricePerM, outputPricePerM, cachedInputPricePerM,
    dailyCostLimit, freeConfirmed, enabled: true,
  }
}

function fetchWithTimeout(url, options, timeoutMs) {
  return fetch(url, {...options, redirect: 'manual', signal: AbortSignal.timeout(timeoutMs)})
}

function assertSafeRequestUrl(url) {
  let parsed
  try { parsed = new URL(url) } catch { throw fail('服务商地址无效', 400, 'AI_PROVIDER_URL') }
  if (parsed.protocol !== 'https:' || unsafeHost(parsed.hostname)) throw fail('服务商地址不安全，已阻止请求', 400, 'AI_PROVIDER_URL')
}

async function safeFetch(url, options, timeoutMs) {
  assertSafeRequestUrl(url)
  const response = await fetchWithTimeout(url, options, timeoutMs)
  if (response.status >= 300 && response.status < 400) throw fail('服务商返回重定向，已阻止以避免泄露 API Key', 502, 'AI_PROVIDER_REDIRECT')
  return response
}

export async function listProviderModels({db, env, config, id}) {
  if (id) {
    const row = await recordProvider(db, id)
    if (row.kind === 'gemini') return {provider: row.id, reserved: true, models: []}
  }
  const provider = id ? await providerFromRow(await recordProvider(db, id), env, {requirePricing: false}) : await resolveProvider({db, env, config})
  if (provider.kind === 'workers') return {provider: provider.id, models: DEFAULT_ALLOWED_MODELS.filter(isPriced)}
  if (provider.kind === 'gemini') return {provider: provider.id, reserved: true, models: []}
  const response = await safeFetch(provider.baseUrl + '/models', {headers: {Authorization: 'Bearer ' + provider.apiKey}}, Number(config.timeoutMs) || 12000)
  if (!response.ok) throw fail('服务商模型列表请求失败：HTTP ' + response.status, 502, 'AI_PROVIDER_HTTP')
  const data = await response.json().catch(() => null)
  const models = Array.isArray(data?.data) ? data.data.map(item => String(item?.id || '')).filter(Boolean).slice(0, 200) : []
  return {provider: provider.id, models}
}

export async function testProvider({db, env, config, id}) {
  if (id) {
    const row = await recordProvider(db, id)
    if (row.kind === 'gemini') return {ok: false, reserved: true, provider: row.id, kind: 'gemini'}
  }
  const provider = id ? await providerFromRow(await recordProvider(db, id), env, {requirePricing: false}) : await resolveProvider({db, env, config})
  if (provider.kind === 'workers') return {ok: !!env.AI, provider: provider.id, kind: 'workers', models: DEFAULT_ALLOWED_MODELS.filter(isPriced)}
  if (provider.kind === 'gemini') return {ok: false, reserved: true, provider: provider.id, kind: 'gemini'}
  const response = await safeFetch(provider.baseUrl + '/models', {headers: {Authorization: 'Bearer ' + provider.apiKey}}, Number(config.timeoutMs) || 12000)
  if (!response.ok) throw fail('服务商连接失败：HTTP ' + response.status, 502, 'AI_PROVIDER_HTTP')
  return {ok: true, provider: provider.id, kind: 'openai'}
}

export async function chatProvider({env, provider, messages, maxTokens, timeoutMs, params = {}}) {
  if (provider.kind === 'gemini') throw fail('Gemini 原生协议已预留，当前未启用', 503, 'AI_GEMINI_RESERVED')
  if (provider.kind === 'openai') {
    const body = {model: provider.model, messages, max_tokens: maxTokens, ...params}
    const response = await safeFetch(provider.baseUrl + '/chat/completions', {
      method: 'POST',
      headers: {Authorization: 'Bearer ' + provider.apiKey, 'Content-Type': 'application/json'},
      body: JSON.stringify(body),
    }, timeoutMs)
    const data = await response.json().catch(() => null)
    if (!response.ok) throw fail('服务商请求失败：HTTP ' + response.status, 502, 'AI_PROVIDER_HTTP')
    const content = data?.choices?.[0]?.message?.content
    if (typeof content !== 'string') throw fail('服务商返回缺少内容', 502, 'AI_PROVIDER_OUTPUT')
    return {response: content, usage: data?.usage || null}
  }
  if (!env?.AI) throw fail('没有 Workers AI Binding', 503, 'AI_BINDING')
  let timer
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(fail('AI 超时', 408, 'AI_TIMEOUT')), timeoutMs) })
  try { return await Promise.race([env.AI.run(provider.model, {messages, max_tokens: maxTokens, ...params}), timeout]) } finally { clearTimeout(timer) }
}

export async function setDefaultProvider({db, env, config, id}) {
  if (id) {
    const row = await recordProvider(db, id)
    if (!Number(row.enabled)) throw fail('停用的服务商不能设为默认', 409)
    if (row.kind === 'gemini') throw fail('Gemini 原生协议已预留，当前未启用', 409)
    await providerFromRow(row, env)
  }
  const next = {...config, defaultProviderId: id || ''}
  await run(db, 'INSERT INTO ai_config(singleton,json) VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET json=excluded.json,updated=CURRENT_TIMESTAMP', JSON.stringify(next))
  return next
}
