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
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    baseUrl: row.base_url || '',
    model: row.model,
    hasKey: !!row.api_key_cipher,
    maskedKey: row.api_key_cipher ? '••••••••' : '',
    params: json(row.params, {}),
    inputNeuronsPerM: Number(row.input_neurons_per_m) || 0,
    outputNeuronsPerM: Number(row.output_neurons_per_m) || 0,
    enabled: !!Number(row.enabled),
    default: row.id === defaultProviderId,
  }
}

export async function listProviders(db, defaultProviderId = '') {
  const rows = await db.prepare('SELECT * FROM ai_providers ORDER BY updated DESC,id').all()
  return (rows.results || []).map(row => sanitizeProvider(row, defaultProviderId))
}

function validateBase(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  let url
  try { url = new URL(text) } catch { throw fail('Base URL 无效') }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw fail('Base URL 必须是 HTTPS 且不能包含凭证、查询或片段')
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
  const input = Number.isInteger(data.inputNeuronsPerM) ? data.inputNeuronsPerM : (kind === 'openai' ? 100000 : 0)
  const output = Number.isInteger(data.outputNeuronsPerM) ? data.outputNeuronsPerM : (kind === 'openai' ? 300000 : 0)
  if (input < 0 || input > 1e9 || output < 0 || output > 1e9) throw fail('自定义成本需为 0–1,000,000,000')
  const enabled = data.enabled === undefined ? true : !!data.enabled
  let id = data.id ? String(data.id) : crypto.randomUUID().replaceAll('-', '').slice(0, 24)
  if (!/^[a-z0-9]{8,32}$/.test(id)) throw fail('服务商 ID 无效')
  const old = data.id ? await first(db, 'SELECT * FROM ai_providers WHERE id=?', id) : null
  if (data.id && !old) throw fail('服务商不存在', 404)
  let cipher = old?.api_key_cipher || null
  if (kind === 'openai' && Object.hasOwn(data, 'apiKey')) {
    const key = String(data.apiKey || '').trim()
    if (key) cipher = await encryptSecret(key, env.AI_SECRET)
    else if (!old) throw fail('OpenAI Compatible 必须填写 API Key')
  }
  if (kind === 'openai' && !cipher) throw fail('OpenAI Compatible 必须填写 API Key')
  if (kind === 'workers') cipher = null
  await run(db, `INSERT INTO ai_providers(id,name,kind,base_url,model,api_key_cipher,params,input_neurons_per_m,output_neurons_per_m,enabled,updated)
    VALUES(?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name,kind=excluded.kind,base_url=excluded.base_url,model=excluded.model,api_key_cipher=excluded.api_key_cipher,params=excluded.params,input_neurons_per_m=excluded.input_neurons_per_m,output_neurons_per_m=excluded.output_neurons_per_m,enabled=excluded.enabled,updated=CURRENT_TIMESTAMP`,
    id, name, kind, baseUrl, model, cipher, JSON.stringify(params), input, output, enabled ? 1 : 0)
  const row = await first(db, 'SELECT * FROM ai_providers WHERE id=?', id)
  return sanitizeProvider(row)
}

export async function deleteProvider(db, id) {
  const row = await first(db, 'SELECT * FROM ai_providers WHERE id=?', id)
  if (!row) throw fail('服务商不存在', 404)
  await run(db, 'DELETE FROM ai_providers WHERE id=?', id)
  const config = await first(db, 'SELECT json FROM ai_config WHERE singleton=1')
  const next = {...json(config?.json, {}), defaultProviderId: ''}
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
    inputNeuronsPerM: priceFor(config.model).input,
    outputNeuronsPerM: priceFor(config.model).output,
    enabled: true,
  }
}

async function providerFromRow(row, env) {
  if (row.kind === 'gemini') throw fail('Gemini 原生协议已预留，当前未启用', 503, 'AI_GEMINI_RESERVED')
  if (row.kind === 'workers') {
    if (!env?.AI) throw fail('没有 Workers AI Binding', 503, 'AI_BINDING')
    if (!isPriced(row.model)) throw fail('Workers 模型未授权或无法核算', 503, 'AI_MODEL')
    return {
      id: row.id, name: row.name, kind: 'workers', model: row.model, baseUrl: '', apiKey: '', params: json(row.params, {}),
      inputNeuronsPerM: priceFor(row.model).input, outputNeuronsPerM: priceFor(row.model).output, enabled: true,
    }
  }
  if (!row.api_key_cipher) throw fail('服务商缺少 API Key', 409, 'AI_KEY')
  const apiKey = await decryptSecret(row.api_key_cipher, env.AI_SECRET)
  return {
    id: row.id, name: row.name, kind: 'openai', model: row.model, baseUrl: row.base_url, apiKey, params: json(row.params, {}),
    inputNeuronsPerM: Number(row.input_neurons_per_m) || 100000, outputNeuronsPerM: Number(row.output_neurons_per_m) || 300000, enabled: true,
  }
}

function fetchWithTimeout(url, options, timeoutMs) {
  return fetch(url, {...options, signal: AbortSignal.timeout(timeoutMs)})
}

export async function listProviderModels({db, env, config, id}) {
  if (id) {
    const row = await recordProvider(db, id)
    if (row.kind === 'gemini') return {provider: row.id, reserved: true, models: []}
  }
  const provider = id ? await providerFromRow(await recordProvider(db, id), env) : await resolveProvider({db, env, config})
  if (provider.kind === 'workers') return {provider: provider.id, models: DEFAULT_ALLOWED_MODELS.filter(isPriced)}
  if (provider.kind === 'gemini') return {provider: provider.id, reserved: true, models: []}
  const response = await fetchWithTimeout(provider.baseUrl + '/models', {headers: {Authorization: 'Bearer ' + provider.apiKey}}, Number(config.timeoutMs) || 12000)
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
  const provider = id ? await providerFromRow(await recordProvider(db, id), env) : await resolveProvider({db, env, config})
  if (provider.kind === 'workers') return {ok: !!env.AI, provider: provider.id, kind: 'workers', models: DEFAULT_ALLOWED_MODELS.filter(isPriced)}
  if (provider.kind === 'gemini') return {ok: false, reserved: true, provider: provider.id, kind: 'gemini'}
  const response = await fetchWithTimeout(provider.baseUrl + '/models', {headers: {Authorization: 'Bearer ' + provider.apiKey}}, Number(config.timeoutMs) || 12000)
  if (!response.ok) throw fail('服务商连接失败：HTTP ' + response.status, 502, 'AI_PROVIDER_HTTP')
  return {ok: true, provider: provider.id, kind: 'openai'}
}

export async function chatProvider({env, provider, messages, maxTokens, timeoutMs, params = {}}) {
  if (provider.kind === 'gemini') throw fail('Gemini 原生协议已预留，当前未启用', 503, 'AI_GEMINI_RESERVED')
  if (provider.kind === 'openai') {
    const body = {model: provider.model, messages, max_tokens: maxTokens, ...params}
    const response = await fetchWithTimeout(provider.baseUrl + '/chat/completions', {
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
