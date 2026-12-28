'use strict'
// 填空题答案归一化（前端镜像）。与 backend/math/answer.js 保持逐字一致的算法：
// basicNorm 保留旧版语义，mathNorm 只做确定性字符串归一，不做代数等价，不使用 eval。
;(function (root) {
  function basicNorm(value) {
    return String(value ?? '').replace(/^ +| +$/g, '').replace(/[A-Z]/g, c => c.toLowerCase())
  }

  var SUPERSCRIPTS = {
    '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
    '⁺': '+', '⁻': '-', 'ⁿ': 'n', 'ⁱ': 'i', 'ˣ': 'x'
  }
  var SUBSCRIPTS = {
    '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9',
    '₊': '+', '₋': '-', 'ₙ': 'n'
  }

  function scriptify(value, map, mark) {
    var out = ''
    var run = ''
    for (var i = 0; i < value.length; i++) {
      var ch = value[i]
      if (Object.prototype.hasOwnProperty.call(map, ch)) { run += map[ch]; continue }
      if (run) { out += mark(run); run = '' }
      out += ch
    }
    if (run) out += mark(run)
    return out
  }

  function readGroup(text, i) {
    if (text[i] === '{') {
      var depth = 0
      for (var k = i; k < text.length; k++) {
        if (text[k] === '{') depth++
        else if (text[k] === '}') {
          depth--
          if (!depth) return { body: text.slice(i + 1, k), end: k + 1 }
        }
      }
      return { body: text.slice(i + 1), end: text.length }
    }
    return { body: text[i] || '', end: i + 1 }
  }

  function replaceCommandGroups(text, command, build) {
    var out = ''
    var i = 0
    while (i < text.length) {
      if (text.slice(i, i + command.length) === command) {
        var first = readGroup(text, i + command.length)
        var second = readGroup(text, first.end)
        out += build(first.body, second.body)
        i = second.end
        continue
      }
      out += text[i]
      i++
    }
    return out
  }

  function replaceSqrt(text) {
    var command = '\\sqrt'
    var out = ''
    var i = 0
    while (i < text.length) {
      if (text.slice(i, i + command.length) !== command) { out += text[i]; i++; continue }
      var at = i + command.length
      var index = ''
      if (text[at] === '[') {
        var end = text.indexOf(']', at)
        if (end > 0) { index = text.slice(at + 1, end); at = end + 1 }
      }
      var group = readGroup(text, at)
      out += index ? 'root(' + index + ',' + group.body + ')' : 'sqrt(' + group.body + ')'
      i = group.end
    }
    return out
  }

  function stripOuterParens(text) {
    var out = text
    for (;;) {
      if (out[0] !== '(') return out
      var depth = 0
      var close = -1
      for (var i = 0; i < out.length; i++) {
        if (out[i] === '(') depth++
        else if (out[i] === ')') {
          depth--
          if (!depth) { close = i; break }
        }
      }
      if (close !== out.length - 1) return out
      out = out.slice(1, -1)
    }
  }

  function stripAtomParens(text) {
    return text.replace(/\(([A-Za-z0-9.\-]+)\)(?!\s*\^)/g, '$1')
  }

  function tidyExponent(text) {
    var out = text
    for (;;) {
      var next = out.replace(/\^\(([A-Za-z0-9.\-]+)\)/g, '^$1').replace(/\^\{([^{}]*)\}/g, '^$1')
      if (next === out) return out
      out = next
    }
  }

  function dropImplicitTimes(text) {
    var out = ''
    for (var i = 0; i < text.length; i++) {
      var ch = text[i]
      if (ch !== '*') { out += ch; continue }
      var prev = out[out.length - 1] || ''
      var next = ''
      for (var k = i + 1; k < text.length; k++) { if (!/\s/.test(text[k])) { next = text[k]; break } }
      var softLeft = /[A-Za-z)\]]/.test(prev)
      var softRight = /[A-Za-z(\[]/.test(next)
      if (softLeft || softRight) continue
      out += ch
    }
    return out
  }

  function mathNorm(value) {
    var text = String(value ?? '')
    text = scriptify(text, SUPERSCRIPTS, run => '^(' + run + ')')
    text = scriptify(text, SUBSCRIPTS, run => '_(' + run + ')')
    text = text.normalize('NFKC')
    text = text
      .replace(/[−‐‑–—‒]/g, '-')
      .replace(/[＋]/g, '+').replace(/[－]/g, '-').replace(/[＝]/g, '=')
      .replace(/[×⋅·∗✕✖]/g, '*').replace(/[÷∕]/g, '/')
    text = text.replace(/\\left\b|\\right\b|\\big\b|\\Big\b|\\bigg\b|\\Bigg\b|\\displaystyle\b|\\limits\b|\\nolimits\b|\\quad\b|\\qquad\b/g, '')
    text = text.replace(/\\[!,;:]/g, '')
    text = text.replace(/\\(mathrm|mathit|mathbf|text|textrm|operatorname)\s*\{([^{}]*)\}/g, '$2')
    text = replaceCommandGroups(text, '\\dfrac', (a, b) => '((' + a + ')/(' + b + '))')
    text = replaceCommandGroups(text, '\\tfrac', (a, b) => '((' + a + ')/(' + b + '))')
    text = replaceCommandGroups(text, '\\frac', (a, b) => '((' + a + ')/(' + b + '))')
    text = replaceSqrt(text)
    text = text.replace(/\\cdot\b|\\times\b/g, '*').replace(/\\div\b/g, '/')
    text = text.replace(/\\pi\b/g, 'pi')
    text = text.replace(/\\infty\b/g, 'infty')
    text = text.replace(/\\([A-Za-z]+)/g, '$1')
    text = text.replace(/\s+/g, '')
    text = text.replace(/\{\}/g, '')
    text = text.replace(/\{([^{}]*)\}/g, '$1')
    text = text.replace(/\^\{([^{}]*)\}/g, '^($1)')
    text = text.replace(/_\{([^{}]*)\}/g, '_($1)')
    text = tidyExponent(text)
    text = stripOuterParens(text)
    text = stripAtomParens(text)
    text = stripOuterParens(text)
    text = dropImplicitTimes(text)
    return text.toLowerCase()
  }

  function sameAnswer(expected, actual) {
    if (basicNorm(expected) === basicNorm(actual)) return true
    return mathNorm(expected) === mathNorm(actual)
  }

  root.AtlasAnswerNorm = { basicNorm: basicNorm, mathNorm: mathNorm, sameAnswer: sameAnswer }
})(typeof globalThis !== 'undefined' ? globalThis : this)
