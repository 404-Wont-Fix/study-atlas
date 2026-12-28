'use strict'
// MathLive 按需加载：只有第一次打开数学键盘时才会下载，不影响试卷首屏。
// 组件随仓库内置（web/vendor/mathlive），同源加载，离线可用且不受第三方 CDN 波动影响。
;(function (root) {
  var VERSION = '0.111.4'
  var BASE = '/vendor/mathlive/'
  var pending = null
  var state = 'idle'

  function load() {
    if (pending) return pending
    state = 'loading'
    pending = import(BASE + 'mathlive.mjs').then(function (mod) {
      try {
        var field = mod && (mod.MathfieldElement || customElements.get('math-field'))
        if (field) field.fontsDirectory = BASE + 'fonts/'
      } catch (e) {}
      state = 'ready'
      return mod || {}
    }).catch(function () {
      state = 'failed'
      return null
    })
    return pending
  }

  root.MathLiveLoader = {
    load: load,
    version: VERSION,
    base: BASE,
    state: function () { return state }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this)
