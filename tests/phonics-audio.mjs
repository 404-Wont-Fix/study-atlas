import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import {
  AUDIO_ASSETS,
  LETTERS,
  PHONEMES,
  VARIANTS,
  classifyProbe,
  isLetterFile,
  normalizeSymbol,
  phonemeFile,
  phonemeOf,
  playState,
  reasonText,
} from '../ui/lesson/phonemes.ts'
import { audioIds } from '../backend/learning/phonics.js'

const size = file => {
  try { return statSync('web/audio/' + file + '.mp3').size } catch { return -1 }
}

// 1) 44 个音素：符号与文件都唯一，全部指向真实文件
assert.equal(PHONEMES.length, 44, '44 个英式音素')
const symbols = PHONEMES.map(x => normalizeSymbol(x.symbol))
assert.equal(new Set(symbols).size, symbols.length, '音素符号不重复')
const files = PHONEMES.map(x => x.file)
assert.equal(new Set(files).size, files.length, '音素文件不重复')
for (const asset of AUDIO_ASSETS) {
  const bytes = size(asset.file)
  assert.ok(bytes > 0, asset.file + '.mp3 必须存在且非空')
}

// 2) 字母名不能被当成音素
for (const asset of PHONEMES) assert.ok(!isLetterFile(asset.file), asset.file + ' 不是字母名')
assert.equal(phonemeOf('letter11'), undefined)
assert.equal(phonemeOf('letter K'), undefined)
assert.equal(phonemeFile('/k/'), 'k')
assert.equal(phonemeFile('g'), 'g')
assert.equal(phonemeFile('ɡ'), 'g')
assert.equal(phonemeFile('ʃ'), 'sh')
assert.equal(phonemeFile('ð'), 'dh6')
assert.equal(phonemeFile('i:'), 'ii')
assert.equal(phonemeFile('θ'), 'th')

// 3) /ð/ 特别处理：dh6 待核验，dh5 旧版，this6 真人例词
const eth = PHONEMES.find(x => x.symbol === 'ð')
assert.equal(eth.file, 'dh6')
assert.equal(eth.review, 'pending', '/ð/ 未经听审不得标为已通过')
const legacy = VARIANTS.find(x => x.kind === 'legacy')
assert.equal(legacy.file, 'dh5')
const example = VARIANTS.find(x => x.kind === 'example')
assert.equal(example.file, 'this6')
assert.equal(example.example, 'this')

// 4) 26 个字母名独立归类
assert.equal(LETTERS.length, 26)
assert.ok(LETTERS.every(x => x.kind === 'letter'))
assert.equal(LETTERS.find(x => x.note.startsWith('K')).file, 'letter10')

// 5) 后端白名单与清单一致
assert.deepEqual([...audioIds()].sort(), [...files].sort())

// 6) 探测分类器：缺文件 / 空文件 / 格式错误分别成立
assert.equal(classifyProbe({ status: 404 }).state, 'missing')
assert.equal(classifyProbe({ status: 200, bytes: 0 }).state, 'empty')
assert.equal(classifyProbe({ status: 200, bytes: 1200, durationMs: 0 }).state, 'empty')
assert.equal(classifyProbe({ status: 200, bytes: 1200, contentType: 'text/html', error: true }).state, 'format')
assert.equal(classifyProbe({ status: 200, bytes: 1200, contentType: 'audio/mpeg', durationMs: 420 }).state, 'ok')
assert.notEqual(reasonText('missing'), reasonText('empty'))
assert.notEqual(reasonText('empty'), reasonText('format'))

// 7) 状态合成：待核验与不可播
assert.equal(playState(eth, { state: 'ok', durationMs: 500 }), 'pending')
assert.equal(playState(PHONEMES.find(x => x.file === 'k'), { state: 'ok', durationMs: 400 }), 'playable')
assert.equal(playState(PHONEMES.find(x => x.file === 'k'), { state: 'missing' }), 'none')
assert.equal(playState(LETTERS[10], { state: 'ok', durationMs: 400 }), 'playable')

console.log('Phonics audio inventory, /ð/ review state and probe classifier passed')
