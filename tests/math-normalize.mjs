// 填空判分归一化：用例表 + 前后端镜像一致性
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {basicNorm, mathNorm, sameAnswer} from '../backend/math/answer.js'

const source = readFileSync(new URL('../web/js/core/answer-norm.js', import.meta.url), 'utf8')
const mirror = new Function('globalThis', source + '\nreturn globalThis.AtlasAnswerNorm')(globalThis)
assert.equal(typeof mirror.mathNorm, 'function', '前端镜像未导出 mathNorm')

const legacy = [
  ['LIFO', ' lifo '], ['后进先出', '后进先出'], ['A', 'a'], ['第5章', '第5章']
]
for (const [a, b] of legacy) {
  assert.equal(basicNorm(a), basicNorm(b), '旧语义回归：' + a + ' / ' + b)
  assert.equal(sameAnswer(a, b), true, '旧答案必须仍判对：' + a + ' / ' + b)
}

const equal = [
  ['3x^2', '3X^2'],
  ['3x^2', '3x²'],
  ['3x^2', '3*x^2'],
  ['3x^2', '3x^{2}'],
  ['3x^2', ' 3 x ^ 2 '],
  ['3x^2', '3x^{ 2 }'],
  ['-12x^2+15x-8', '−12x²+15x−8'],
  ['-12x^2+15x-8', '－12x^2＋15x－8'],
  ['30x^5-12x^3+14x-8', '30x^{5}-12x^{3}+14x-8'],
  ['(2x+3)/5', '\\frac{2x+3}{5}'],
  ['(2x+3)/5', '\\dfrac{2x+3}{5}'],
  ['(2x+3)/5', '（2x+3）/5'],
  ['sqrt(x^2+1)', '\\sqrt{x^2+1}'],
  ['sqrt(x^2+1)', '√(x^2+1)'.replace('√', 'sqrt')],
  ['(x^2-1)/(x+1)', '\\frac{x^2-1}{x+1}'],
  ['x/y', '\\frac{x}{y}'],
  ['x^-1', 'x^{-1}'],
  ['x^-1', 'x⁻¹'],
  ['2(x+1)', '2*(x+1)'],
  ['x^2+1', '\\left(x^2+1\\right)'],
  ['pi', '\\pi'],
  ['x^2', '\\mathrm{x}^{2}']
]
for (const [key, input] of equal) {
  assert.equal(sameAnswer(key, input), true, '应判等：' + key + ' ⇔ ' + input + '\n  norm=' + mathNorm(input))
}

const unequal = [
  ['3x^2', '3x^3'],
  ['2*3', '23'],
  ['3*4', '12'],
  ['(3x)^2', '3x^2'],
  ['x^2', 'x2'],
  ['sqrt(2)', '2'],
  ['x+1', '1+x'],
  ['-12x^2', '12x^2'],
  ['(x+1)^2', 'x^2+2x+1'],
  ['x^2', 'x^(2x)'],
  ['5', '5.0']
]
for (const [key, input] of unequal) {
  assert.equal(sameAnswer(key, input), false, '不应判等：' + key + ' / ' + input)
}

const samples = [...legacy.flat(), ...equal.flat(), ...unequal.flat(), '', '  ', '$x^2$', '\\frac12', '\\sqrt[3]{x}']
for (const text of samples) {
  assert.equal(mathNorm(text), mirror.mathNorm(text), '前后端 mathNorm 不一致：' + text)
  assert.equal(basicNorm(text), mirror.basicNorm(text), '前后端 basicNorm 不一致：' + text)
  assert.equal(sameAnswer(text, text), true, '自反性失败：' + text)
}

assert.equal(mathNorm('\\frac12'), '1/2', '无花括号分数：' + mathNorm('\\frac12'))
assert.equal(mathNorm('\\sqrt[3]{x}'), 'root(3,x)', '任意次根式：' + mathNorm('\\sqrt[3]{x}'))
assert.ok(!/(^|[^A-Za-z_.$])eval\s*\(/m.test(source + readFileSync(new URL('../backend/math/answer.js', import.meta.url), 'utf8')), '禁止使用 eval()')

console.log('math-normalize passed · ' + samples.length + ' 条镜像用例')
