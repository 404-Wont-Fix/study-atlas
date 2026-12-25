export const DEFAULT_MODEL = '@cf/google/gemma-4-26b-a4b-it'

// Neurons per 1M tokens, copied from the official Workers AI pricing table
// checked on 2026-12-25. Only priced, explicitly allowed models are usable.
export const MODEL_PRICING = {
  '@cf/google/gemma-4-26b-a4b-it': {input: 9091, output: 27273, paidOnly: false},
  '@cf/ibm-granite/granite-4.0-h-micro': {input: 1542, output: 10158, paidOnly: false},
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast': {input: 26668, output: 204805, paidOnly: false},
  '@cf/qwen/qwen3.8-27b': {input: 40909, output: 290909, paidOnly: false},
  '@cf/openai/gpt-oss-20b': {input: 18182, output: 27273, paidOnly: false},
  '@cf/mistralai/mistral-small-3.1-24b-instruct': {input: 31876, output: 50488, paidOnly: false},
}

export const DEFAULT_ALLOWED_MODELS = [
  DEFAULT_MODEL,
  '@cf/ibm-granite/granite-4.0-h-micro',
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  '@cf/qwen/qwen3.8-27b',
  '@cf/openai/gpt-oss-20b',
  '@cf/mistralai/mistral-small-3.1-24b-instruct',
]

export function priceFor(model) {
  return MODEL_PRICING[model] || null
}

export function isPriced(model) {
  return !!priceFor(model) && !priceFor(model).paidOnly
}

export function estimateTokens(text) {
  const value = String(text || '')
  if (!value) return 0
  return Math.max(1, Math.ceil(Array.from(value).length / 4))
}

export function conservativeNeurons(model, {inputTokens, maxOutputTokens}) {
  const price = priceFor(model)
  if (!price) return null
  const input = Math.max(0, Math.ceil(Number(inputTokens) || 0))
  const output = Math.max(0, Math.ceil(Number(maxOutputTokens) || 0))
  return Math.max(1, Math.ceil(input * price.input / 1e6 + output * price.output / 1e6))
}

export function actualNeurons(model, {promptTokens, completionTokens}) {
  const price = priceFor(model)
  if (!price) return null
  return Math.max(0, Math.ceil((Math.max(0, Number(promptTokens) || 0) * price.input + Math.max(0, Number(completionTokens) || 0) * price.output) / 1e6))
}
