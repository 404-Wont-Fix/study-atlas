const encoder = new TextEncoder()
const decoder = new TextDecoder()
const bytesToBase64 = bytes => btoa(String.fromCharCode(...bytes))
const base64ToBytes = value => Uint8Array.from(atob(value), c => c.charCodeAt(0))

async function keyFor(secret) {
  if (!secret || String(secret).length < 16) throw Object.assign(new Error('未配置 AI_SECRET，无法保存第三方密钥'), {status: 503})
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(String(secret)))
  return crypto.subtle.importKey('raw', digest, {name: 'AES-GCM'}, false, ['encrypt', 'decrypt'])
}

export async function encryptSecret(value, secret) {
  const key = await keyFor(secret)
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, encoder.encode(String(value)))
  return 'v1.' + bytesToBase64(iv) + '.' + bytesToBase64(new Uint8Array(encrypted))
}

export async function decryptSecret(value, secret) {
  if (!value) return ''
  const [version, ivText, cipherText] = String(value).split('.')
  if (version !== 'v1' || !ivText || !cipherText) throw Object.assign(new Error('第三方密钥格式无效'), {status: 503})
  const key = await keyFor(secret)
  const plain = await crypto.subtle.decrypt({name: 'AES-GCM', iv: base64ToBytes(ivText)}, key, base64ToBytes(cipherText))
  return decoder.decode(plain)
}
