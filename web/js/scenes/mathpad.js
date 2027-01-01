'use strict'
// 可视化数学键盘：MathLive 懒加载 + 自定义公式区/数字区，服务答案填空、草稿插入与公式编辑。
;(function () {
  const GEOM_KEY = 'atlas.mathpad.v1'
  const TABS = [
    {
      id: 'common', name: '常用', keys: [
        {i: 'x', l: 'x', n: '字母 x'}, {i: 'y', l: 'y', n: '字母 y'}, {i: 'a', l: 'a', n: '字母 a'},
        {i: 'b', l: 'b', n: '字母 b'}, {i: 'n', l: 'n', n: '字母 n'},
        {i: '^{2}', l: 'x^2', n: '平方'}, {i: '^{3}', l: 'x^3', n: '立方'}, {i: '^{#?}', l: 'x^n', n: '任意次方'},
        {i: '\\sqrt{#0}', l: '\\sqrt{x}', n: '平方根'}, {i: '\\sqrt[#0]{#?}', l: '\\sqrt[n]{x}', n: '任意次根'},
        {i: '\\frac{#0}{#?}', l: '\\frac{a}{b}', n: '分数'}, {i: '\\left(#0\\right)', l: '(\\,)', n: '圆括号'},
        {i: '\\left[#0\\right]', l: '[\\,]', n: '方括号'}, {i: '\\left|#0\\right|', l: '|x|', n: '绝对值'},
        {i: '\\pm', l: '\\pm', n: '正负号'},
        {i: '\\pi', l: '\\pi', n: '圆周率'}, {i: 'e', l: 'e', n: '自然常数'}, {i: '\\infty', l: '\\infty', n: '无穷'},
        {i: "'", l: "'", n: '撇号'}, {i: '=', l: '=', n: '等号'}
      ]
    },
    {
      id: 'algebra', name: '代数', keys: [
        {i: '\\frac{#0}{#?}', l: '\\frac{a}{b}', n: '分数'}, {i: '^{#?}', l: 'x^{n}', n: '乘方'},
        {i: '^{-#?}', l: 'x^{-n}', n: '负指数'}, {i: '\\sqrt{#0}', l: '\\sqrt{x}', n: '平方根'},
        {i: '\\sqrt[#0]{#?}', l: '\\sqrt[n]{x}', n: '任意次根'}, {i: '\\left|#0\\right|', l: '|x|', n: '绝对值'},
        {i: '\\left(#0\\right)', l: '(\\,)', n: '圆括号'}, {i: '\\left[#0\\right]', l: '[\\,]', n: '方括号'},
        {i: '=', l: '=', n: '等于'}, {i: '\\ne', l: '\\ne', n: '不等于'},
        {i: '<', l: '<', n: '小于'}, {i: '>', l: '>', n: '大于'},
        {i: '\\le', l: '\\le', n: '小于等于'}, {i: '\\ge', l: '\\ge', n: '大于等于'},
        {i: '^{#?}', l: 'x^{n}', n: '上标'}, {i: '_{#?}', l: 'x_{n}', n: '下标'},
        {i: '\\%', l: '\\%', n: '百分号'}, {i: '\\cdot', l: '\\cdot', n: '乘法点'},
        {i: '\\div', l: '\\div', n: '除号'}, {i: '\\times', l: '\\times', n: '乘号'}
      ]
    },
    {
      id: 'function', name: '函数', keys: [
        {i: 'f\\left(#0\\right)', l: 'f(x)', n: '函数 f'}, {i: 'g\\left(#0\\right)', l: 'g(x)', n: '函数 g'},
        {i: '\\sin\\left(#0\\right)', l: '\\sin', n: '正弦'}, {i: '\\cos\\left(#0\\right)', l: '\\cos', n: '余弦'},
        {i: '\\tan\\left(#0\\right)', l: '\\tan', n: '正切'}, {i: '\\cot\\left(#0\\right)', l: '\\cot', n: '余切'},
        {i: '\\ln\\left(#0\\right)', l: '\\ln', n: '自然对数'}, {i: '\\log_{#0}\\left(#?\\right)', l: '\\log_a', n: '对数'},
        {i: 'e^{#?}', l: 'e^{x}', n: '指数函数'}, {i: '\\arcsin\\left(#0\\right)', l: '\\arcsin', n: '反正弦'},
        {i: '\\arccos\\left(#0\\right)', l: '\\arccos', n: '反余弦'}, {i: '\\arctan\\left(#0\\right)', l: '\\arctan', n: '反正切'},
        {i: '\\sin^{2}\\left(#0\\right)', l: '\\sin^{2}', n: '正弦平方'}, {i: '\\cos^{2}\\left(#0\\right)', l: '\\cos^{2}', n: '余弦平方'},
        {i: '\\tan^{2}\\left(#0\\right)', l: '\\tan^{2}', n: '正切平方'}, {i: '\\sqrt{#0}', l: '\\sqrt{x}', n: '平方根'},
        {i: '\\frac{#0}{#?}', l: '\\frac{a}{b}', n: '分数'}, {i: '\\left(#0\\right)', l: '(\\,)', n: '圆括号'},
        {i: '\\left|#0\\right|', l: '|x|', n: '绝对值'}, {i: '\\infty', l: '\\infty', n: '无穷'}
      ]
    },
    {
      id: 'calculus', name: '高数', keys: [
        {i: "f'\\left(#0\\right)", l: "f'(x)", n: '一阶导数'}, {i: "f''\\left(#0\\right)", l: "f''(x)", n: '二阶导数'},
        {i: '\\frac{dy}{dx}', l: '\\frac{dy}{dx}', n: '导数'}, {i: '\\frac{d#0}{d#?}', l: '\\frac{dy}{dx}', n: '微分'},
        {i: '\\lim_{x\\to #0}{#?}', l: '\\lim_{x\\to a}', n: '极限'}, {i: '\\lim_{x\\to\\infty}{#?}', l: '\\lim_{x\\to\\infty}', n: '无穷极限'},
        {i: '\\int{#0}\\,dx', l: '\\int', n: '不定积分'}, {i: '\\int_{#0}^{#?}{#?}\\,dx', l: '\\int_a^b', n: '定积分'},
        {i: '\\sum_{#0}^{#?}{#?}', l: '\\sum', n: '求和'}, {i: 'dx', l: 'dx', n: '微分 dx'},
        {i: 'dy', l: 'dy', n: '微分 dy'}, {i: '\\frac{\\partial #0}{\\partial #?}', l: '\\frac{\\partial}{\\partial x}', n: '偏导数'},
        {i: '\\left(#0\\right)', l: '(\\,)', n: '圆括号'}, {i: '\\left[#0\\right]', l: '[\\,]', n: '方括号'},
        {i: '\\frac{#0}{#?}', l: '\\frac{a}{b}', n: '分数'}, {i: '^{#?}', l: 'x^{n}', n: '乘方'},
        {i: '\\to', l: '\\to', n: '趋近'}, {i: '\\infty', l: '\\infty', n: '无穷'},
        {i: '\\Delta', l: '\\Delta', n: '增量'}, {i: '=', l: '=', n: '等于'}
      ]
    },
    {
      id: 'symbol', name: '符号', keys: [
        {i: '\\alpha', l: '\\alpha', n: '阿尔法'}, {i: '\\beta', l: '\\beta', n: '贝塔'},
        {i: '\\gamma', l: '\\gamma', n: '伽马'}, {i: '\\delta', l: '\\delta', n: '德尔塔'},
        {i: '\\theta', l: '\\theta', n: '西塔'}, {i: '\\lambda', l: '\\lambda', n: '兰姆达'},
        {i: '\\mu', l: '\\mu', n: '缪'}, {i: '\\pi', l: '\\pi', n: '派'},
        {i: '\\sigma', l: '\\sigma', n: '西格玛'}, {i: '\\varphi', l: '\\varphi', n: '斐'},
        {i: '\\omega', l: '\\omega', n: '欧米伽'}, {i: '\\Delta', l: '\\Delta', n: '大写德尔塔'},
        {i: '\\in', l: '\\in', n: '属于'}, {i: '\\notin', l: '\\notin', n: '不属于'},
        {i: '\\cup', l: '\\cup', n: '并集'}, {i: '\\cap', l: '\\cap', n: '交集'},
        {i: '\\subseteq', l: '\\subseteq', n: '包含于'}, {i: '\\varnothing', l: '\\varnothing', n: '空集'},
        {i: '\\le', l: '\\le', n: '小于等于'}, {i: '\\ge', l: '\\ge', n: '大于等于'}
      ]
    }
  ]

  const NUM_PAD = [
    {act: 'cmd', v: 'deleteAll', l: 'AC', n: '清空当前公式'},
    {act: 'cmd', v: 'deleteBackward', l: '⌫', n: '退格'},
    {act: 'insert', v: '\\%', l: '%', n: '百分号'},
    {act: 'insert', v: '\\div', l: '÷', n: '除号'},
    {act: 'insert', v: '7', l: '7', n: '7'},
    {act: 'insert', v: '8', l: '8', n: '8'},
    {act: 'insert', v: '9', l: '9', n: '9'},
    {act: 'insert', v: '\\times', l: '×', n: '乘号'},
    {act: 'insert', v: '4', l: '4', n: '4'},
    {act: 'insert', v: '5', l: '5', n: '5'},
    {act: 'insert', v: '6', l: '6', n: '6'},
    {act: 'insert', v: '-', l: '−', n: '减号'},
    {act: 'insert', v: '1', l: '1', n: '1'},
    {act: 'insert', v: '2', l: '2', n: '2'},
    {act: 'insert', v: '3', l: '3', n: '3'},
    {act: 'insert', v: '+', l: '＋', n: '加号'},
    {act: 'sign', v: '', l: '±', n: '正负号'},
    {act: 'insert', v: '0', l: '0', n: '0'},
    {act: 'insert', v: '.', l: '.', n: '小数点'},
    {act: 'confirm', v: '', l: '确认', n: '确认当前公式'}
  ]

  const MOVE_PAD = [
    {act: 'cmd', v: 'moveBackward', l: '◀', n: '光标左移'},
    {act: 'cmd', v: 'moveForward', l: '▶', n: '光标右移'},
    {act: 'cmd', v: 'moveToPreviousPlaceholder', l: '上一空', n: '上一占位符'},
    {act: 'cmd', v: 'moveToNextPlaceholder', l: '下一空', n: '下一占位符'},
    {act: 'cmd', v: 'moveAfterParent', l: '退出结构', n: '退出当前公式结构'}
  ]

  let mpEl = null, mpHead = null, mpTargetEl = null, mpFieldHost = null, mpBody = null
  let mpTabsEl = null, mpKeysEl = null, mpRightEl = null, mpMoveEl = null, mpConfirmEl = null, mpNoteEl = null
  let mpField = null, mpFallback = null, mpReady = false, mpDegraded = false
  let mpOpen = false, mpMinimized = false, mpPinned = false, mpMode = 'answer'
  let mpTarget = null, mpObjectId = '', mpOnSave = null, mpInsertPoint = null
  let mpTab = 'common', mpPane = 'keys', mpStash = '', mpBusy = false
  let mpDrag = null, mpGeoObserver = null, mpOpenedAt = 0, mpOpenedIdx = 0
  const mpStashMap = new Map()
  let pendingAnswer = null

  const activeBlank = {i: null, j: null}

  function esc(v) { return String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';') }
  function warn(msg) { if (typeof toast === 'function') toast(msg) }

  function mathHtml(latex, fallback) {
    if (window.katex) {
      try { return window.katex.renderToString(latex, {throwOnError: false, displayMode: false}) } catch {}
    }
    return '<span class="mathPadPlain">' + esc(fallback || latex) + '</span>'
  }

  /* ---------- 几何与持久化 ---------- */

  function readGeo() {
    try {
      const g = JSON.parse(localStorage.getItem(GEOM_KEY) || 'null')
      if (!g || typeof g !== 'object') return null
      return g
    } catch { return null }
  }

  function saveGeo() {
    if (!mpEl) return
    try {
      const r = mpEl.getBoundingClientRect()
      localStorage.setItem(GEOM_KEY, JSON.stringify({
        x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height),
        pinned: mpPinned
      }))
    } catch {}
  }

  function clampGeo() {
    if (!mpEl) return
    const r = mpEl.getBoundingClientRect()
    const w = Math.min(r.width || 680, innerWidth - 16)
    const h = Math.min(r.height || 320, innerHeight - 16)
    let x = r.left, y = r.top
    if (!Number.isFinite(x)) x = (innerWidth - w) / 2
    if (!Number.isFinite(y)) y = innerHeight - h - 24
    x = Math.max(8, Math.min(innerWidth - w - 8, x))
    y = Math.max(8, Math.min(innerHeight - h - 8, y))
    mpEl.style.width = w + 'px'
    mpEl.style.height = h + 'px'
    mpEl.style.left = x + 'px'
    mpEl.style.top = y + 'px'
    mpEl.style.right = 'auto'
    mpEl.style.bottom = 'auto'
  }

  /* ---------- 构建面板 ---------- */

  function build() {
    if (mpEl) return
    const el = document.createElement('section')
    el.className = 'mathPad'
    el.hidden = true
    el.setAttribute('role', 'dialog')
    el.setAttribute('aria-label', '数学公式键盘')
    Atlas.markup(el,'<header class="mathPadHead">' +
        '<span class="mathPadGrip" aria-hidden="true">⠿</span>' +
        '<b class="mathPadTarget">数学键盘</b>' +
        '<span class="mathPadPanes" role="group" aria-label="面板切换">' +
          '<button type="button" data-pane="keys" aria-pressed="true">公式</button>' +
          '<button type="button" data-pane="digits" aria-pressed="false">数字</button>' +
        '</span>' +
        '<span class="mathPadHeadActions">' +
          '<button type="button" data-mp="undo" title="撤销公式编辑">撤销</button>' +
          '<button type="button" data-mp="redo" title="重做公式编辑">重做</button>' +
          '<button type="button" data-mp="pin" title="固定展开" aria-pressed="false">固定</button>' +
          '<button type="button" data-mp="min" title="收起面板">收起</button>' +
          '<button type="button" data-mp="close" title="关闭面板">关闭</button>' +
        '</span>' +
      '</header>' +
      '<div class="mathPadEditor">' +
        '<div class="mathPadFieldHost"></div>' +
        '<div class="mathPadNote" aria-live="polite"></div>' +
      '</div>' +
      '<div class="mathPadBody">' +
        '<div class="mathPadLeft">' +
          '<div class="mathPadTabs" role="tablist" aria-label="公式分类"></div>' +
          '<div class="mathPadKeys" role="group" aria-label="数学公式"></div>' +
          '<div class="mathPadMove" role="group" aria-label="光标与占位符"></div>' +
        '</div>' +
        '<div class="mathPadRight" role="group" aria-label="数字与运算"></div>' +
      '</div>')
    document.body.append(el)
    mpEl = el
    mpHead = el.querySelector('.mathPadHead')
    mpTargetEl = el.querySelector('.mathPadTarget')
    mpFieldHost = el.querySelector('.mathPadFieldHost')
    mpNoteEl = el.querySelector('.mathPadNote')
    mpTabsEl = el.querySelector('.mathPadTabs')
    mpKeysEl = el.querySelector('.mathPadKeys')
    mpRightEl = el.querySelector('.mathPadRight')
    mpMoveEl = el.querySelector('.mathPadMove')
    mpBody = el.querySelector('.mathPadBody')

    mpHead.addEventListener('pointerdown', headDown)
    mpHead.addEventListener('click', ev => {
      const pane = ev.target.closest('.mathPadPanes [data-pane]')
      if (pane) { ev.preventDefault(); setPane(pane.dataset.pane); return }
      const b = ev.target.closest('[data-mp]')
      if (!b) return
      ev.preventDefault()
      const a = b.dataset.mp
      if (a === 'undo') cmd('undo')
      else if (a === 'redo') cmd('redo')
      else if (a === 'pin') togglePin()
      else if (a === 'min') minimize()
      else if (a === 'close') close()
    })
    mpTabsEl.addEventListener('click', ev => {
      const b = ev.target.closest('[data-tab]')
      if (!b) return
      ev.preventDefault()
      mpTab = b.dataset.tab
      renderTabs()
      renderKeys()
    })
    bindPad(mpKeysEl)
    bindPad(mpRightEl)
    bindPad(mpMoveEl)

    addEventListener('resize', () => { if (mpOpen) { clampGeo(); } })
    document.addEventListener('focusin', ev => {
      const blank = ev.target.closest && ev.target.closest('[data-blank]')
      if (blank) {
        activeBlank.i = +blank.dataset.blank
        activeBlank.j = +blank.dataset.slot
        if (mpOpen && mpMode === 'answer' && mpTarget && (mpTarget.q !== activeBlank.i || mpTarget.slot !== activeBlank.j)) {
          stashCurrent()
          mpTarget = {q: activeBlank.i, slot: activeBlank.j}
          mpStash = mpStashMap.get(stashKeyFor('answer', '', mpTarget)) || ''
    applyValue(mpStash)
          updateTargetLabel()
        }
      }
    })
    document.addEventListener('click', ev => {
      const trigger = ev.target.closest && ev.target.closest('[data-mathpad]')
      if (trigger) {
        ev.preventDefault()
        ev.stopPropagation()
        const [q, slot] = trigger.dataset.mathpad.split(':').map(Number)
        open({mode: 'answer', q, slot})
        return
      }
      const act = ev.target.closest && ev.target.closest('[data-a^="mp"]')
      if (!act) return
      handleAction(act.dataset.a)
    }, true)
    document.addEventListener('keydown', ev => {
      if (!mpOpen || ev.key !== 'Escape' || ev.isComposing) return
      if (document.querySelector('dialog[open]')) return
      ev.preventDefault()
      ev.stopPropagation()
      close()
    }, true)
  }

  function headDown(ev) {
    if (!mpEl || ev.button !== 0) return
    if (ev.target.closest('button')) return
    ev.preventDefault()
    const r = mpEl.getBoundingClientRect()
    mpDrag = {x: ev.clientX, y: ev.clientY, left: r.left, top: r.top, id: ev.pointerId}
    mpEl.classList.add('dragging')
    try { mpHead.setPointerCapture(ev.pointerId) } catch {}
    const move = e => {
      if (!mpDrag || e.pointerId !== mpDrag.id) return
      let x = mpDrag.left + e.clientX - mpDrag.x
      let y = mpDrag.top + e.clientY - mpDrag.y
      x = Math.max(8, Math.min(innerWidth - mpEl.offsetWidth - 8, x))
      y = Math.max(8, Math.min(innerHeight - mpEl.offsetHeight - 8, y))
      mpEl.style.left = x + 'px'
      mpEl.style.top = y + 'px'
      mpEl.style.right = 'auto'
      mpEl.style.bottom = 'auto'
    }
    const end = () => {
      mpDrag = null
      mpEl.classList.remove('dragging')
      mpHead.removeEventListener('pointermove', move)
      mpHead.removeEventListener('pointerup', end)
      mpHead.removeEventListener('pointercancel', end)
      saveGeo()
    }
    mpHead.addEventListener('pointermove', move)
    mpHead.addEventListener('pointerup', end)
    mpHead.addEventListener('pointercancel', end)
  }

  /* ---------- 渲染 ---------- */

  function renderTabs() {
    Atlas.markup(mpTabsEl,TABS.map(t =>
      '<button type="button" role="tab" data-tab="' + t.id + '" aria-selected="' + (t.id === mpTab) + '" class="' + (t.id === mpTab ? 'on' : '') + '">' + t.name + '</button>'
    ).join(''))
  }

  function renderKeys() {
    const tab = TABS.find(t => t.id === mpTab) || TABS[0]
    Atlas.markup(mpKeysEl,tab.keys.map((k, i) =>
      '<button type="button" class="mathPadKey" data-key="' + i + '" title="' + esc(k.n) + '" aria-label="' + esc(k.n) + '">' + mathHtml(k.l, k.n) + '</button>'
    ).join(''))
  }

  function renderNumPad() {
    Atlas.markup(mpRightEl,NUM_PAD.map((k, i) => {
      const label = k.act === 'confirm' ? confirmLabel() : k.l
      const cls = 'mathPadNum' + (k.act === 'confirm' ? ' mathPadConfirm' : '') + (k.act === 'cmd' && k.v === 'deleteAll' ? ' mathPadClear' : '')
      return '<button type="button" class="' + cls + '" data-num="' + i + '" title="' + esc(k.n) + '" aria-label="' + esc(k.n) + '">' + esc(label) + '</button>'
    }).join(''))
    mpConfirmEl = mpRightEl.querySelector('.mathPadConfirm')
  }

  function renderMovePad() {
    Atlas.markup(mpMoveEl,MOVE_PAD.map((k, i) =>
      '<button type="button" class="mathPadMoveBtn" data-move="' + i + '" title="' + esc(k.n) + '">' + esc(k.l) + '</button>'
    ).join(''))
  }

  function confirmLabel() {
    if (mpMode === 'insert') return '插入草稿'
    if (mpMode === 'edit') return '保存修改'
    return '填入答案'
  }

  function bindPad(root) {
    root.addEventListener('pointerdown', ev => {
      const key = ev.target.closest('[data-key]')
      const num = ev.target.closest('[data-num]')
      const mv = ev.target.closest('[data-move]')
      const b = key || num || mv
      if (!b || b.disabled) return
      ev.preventDefault()
      ev.stopPropagation()
      if (key) {
        const tab = TABS.find(t => t.id === mpTab) || TABS[0]
        const k = tab.keys[+key.dataset.key]
        if (k) insertTemplate(k.i)
      } else if (num) {
        const k = NUM_PAD[+num.dataset.num]
        if (k) runNumKey(k)
      } else if (mv) {
        const k = MOVE_PAD[+mv.dataset.move]
        if (k) cmd(k.v)
      }
    })
    root.addEventListener('keydown', ev => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return
      const b = ev.target.closest('[data-key],[data-num],[data-move]')
      if (!b || b.disabled) return
      ev.preventDefault()
      ev.stopPropagation()
      b.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true}))
    })
  }

  /* ---------- 编辑器 ---------- */

  function ensureEditor() {
    if (mpField || mpFallback) return
    mpFieldHost.innerHTML = '<math-field class="mathPadField" aria-label="数学公式输入"></math-field>'
    mpField = mpFieldHost.querySelector('math-field')
    try {
      mpField.setAttribute('math-virtual-keyboard-policy', 'manual')
      mpField.setAttribute('smart-fence', '')
    } catch {}
    if (typeof MathLiveLoader === 'undefined') { degrade('数学组件未加载'); return }
    MathLiveLoader.load().then(mod => {
      if (mpOpen) { renderKeys() }
      mpReady = !!mod
      if (!mod) degrade('网络不可用，已切换为 LaTeX 文本输入')
      else {
        mpNote('可用物理键盘输入，或点击下方按钮插入结构')
        applyValue(mpStash)
        try { mpField.focus({preventScroll: true}) } catch {}
      }
    })
  }

  function degrade(reason) {
    mpDegraded = true
    mpReady = false
    mpFieldHost.innerHTML = '<textarea class="mathPadFallback" aria-label="LaTeX 公式输入" spellcheck="false" autocomplete="off"></textarea>'
    mpFallback = mpFieldHost.querySelector('.mathPadFallback')
    mpFallback.value = mpStash
    mpFallback.addEventListener('input', () => { mpNote('LaTeX 预览模式 · ' + (mpFallback.value ? '' : '请输入公式')) })
    mpNote(reason + '；可直接输入 LaTeX，例如 \\frac{2x+3}{5}')
  }

  function applyValue(v) {
    mpStash = v || ''
    if (mpField && mpReady) { try { mpField.value = mpStash } catch {} }
    else if (mpFallback) mpFallback.value = mpStash
  }

  function value() {
    if (mpField && mpReady) {
      try { return mpField.getValue('latex') || '' } catch { return mpField.value || '' }
    }
    return mpFallback ? mpFallback.value : ''
  }

  function insertTemplate(tpl) {
    if (mpField && mpReady) {
      try {
        if (/^\^/.test(tpl) || /^_/.test(tpl)) {
          let selected = false
          try { selected = !!mpField.selectionIsCollapsed === false } catch {}
          if (selected && /^\^/.test(tpl)) { mpField.insert('\\left(#0\\right)^{#?}'); mpField.focus({preventScroll: true}); return }
          const plain = value().replace(/\\placeholder\{\}/g, '').replace(/\s+/g, '')
          if (!plain) tpl = '#0' + tpl
        }
        mpField.insert(tpl)
        mpField.focus({preventScroll: true})
        return
      } catch {}
    }
    const literal = tpl.replace(/#0|#\?/g, '')
    insertLiteral(literal)
  }

  function insertLiteral(text) {
    const el = mpFallback
    if (!el) return
    const start = el.selectionStart == null ? el.value.length : el.selectionStart
    const end = el.selectionEnd == null ? start : el.selectionEnd
    el.value = el.value.slice(0, start) + text + el.value.slice(end)
    const caret = start + text.length
    try { el.setSelectionRange(caret, caret) } catch {}
    el.focus({preventScroll: true})
  }

  function cmd(name) {
    if (mpField && mpReady) {
      try { mpField.executeCommand(name); mpField.focus({preventScroll: true}) } catch {}
      return
    }
    if (!mpFallback) return
    if (name === 'deleteAll') mpFallback.value = ''
    else if (name === 'deleteBackward') insertLiteral('') || (mpFallback.value = mpFallback.value.slice(0, -1))
    else if (name === 'undo' || name === 'redo') {
      try { document.execCommand(name) } catch {}
    }
  }

  function runNumKey(k) {
    if (k.act === 'insert') insertTemplate(k.v)
    else if (k.act === 'cmd') {
      if (k.v === 'deleteAll') {
        if (mpField && mpReady) {
          try { mpField.executeCommand('selectAll'); mpField.insert('') ; mpField.focus({preventScroll:true}); return } catch {}
        }
        if (mpFallback) { mpFallback.value = ''; mpFallback.focus({preventScroll: true}) }
      } else cmd(k.v)
    } else if (k.act === 'sign') {
      if (mpField && mpReady) {
        try {
          let selected = false
          try { selected = !!mpField.selectionIsCollapsed === false } catch {}
          mpField.insert(selected ? '\\left(-#0\\right)' : '-')
          mpField.focus({preventScroll: true})
        } catch {}
      } else insertLiteral('-')
    } else if (k.act === 'confirm') mpConfirm()
  }

  /* ---------- 打开/关闭 ---------- */

  function stashKeyFor(mode, objectId, target) {
    if (mode === 'insert') return 'insert'
    if (mode === 'edit') return 'edit|' + (objectId || '')
    return 'answer|' + (typeof D!=='undefined' && D?.id || 'local') + '|' + (target ? target.q + ':' + target.slot : 'free')
  }

  function stashCurrent() {
    if (!mpOpen) return
    const text = value().trim()
    const key = stashKeyFor(mpMode, mpObjectId, mpTarget)
    if (text) mpStashMap.set(key, text)
    else if (mpReady || mpFallback) mpStashMap.delete(key)
  }

  function open(opts) {
    build()
    mpOpenedAt = Date.now()
    mpOpenedIdx = typeof activeIndex === 'function' ? activeIndex() : 0
    if (mpOpen && mpMinimized) restore()
    stashCurrent()
    mpMode = (opts && opts.mode) || 'answer'
    if (opts && opts.mode === 'insert') {
      mpTarget = null
      mpObjectId = ''
      mpOnSave = null
      mpInsertPoint = opts.point || null
      mpStash = mpStashMap.get('insert') || ''
    } else if (opts && opts.mode === 'edit') {
      mpTarget = null
      mpObjectId = opts.objectId || ''
      mpOnSave = typeof opts.onSave === 'function' ? opts.onSave : null
      const saved = mpStashMap.get(stashKeyFor('edit', mpObjectId, null))
      mpStash = saved != null ? saved : (opts.latex || '')
    } else {
      const next = opts && opts.q != null ? {q: opts.q, slot: opts.slot != null ? opts.slot : null} : null

      mpTarget = next
      mpObjectId = ''
      mpOnSave = null
      mpInsertPoint = null
      mpStash = mpStashMap.get(stashKeyFor('answer', '', mpTarget)) || ''
    }
    mpOpen = true
    mpEl.hidden = false
    mpEl.dataset.mode = mpMode
    mpEl.dataset.pane = mpPane
    renderTabs()
    renderKeys()
    renderNumPad()
    renderMovePad()
    updateTargetLabel()
    mpNote(mpMode === 'insert' ? '在草稿纸上点击插入位置，或直接编辑公式' : '')
    ensureEditor()
    applyValue(mpStash)
    if (mpGeoObserver) mpGeoObserver.disconnect()
    if (window.ResizeObserver) {
      mpGeoObserver = new ResizeObserver(() => saveGeo())
      mpGeoObserver.observe(mpEl)
    }
    layoutGeo(true)
    if (innerWidth <= 720 && mpMode === 'answer' && mpTarget) {
      requestAnimationFrame(() => {
        const slot = mpTarget.slot == null ? 0 : mpTarget.slot
        const input = document.querySelector('#q' + mpTarget.q + ' [data-blank][data-slot="' + slot + '"]')
        if (input) input.scrollIntoView({block: 'start'})
      })
    }
    if (window.katex) { renderKeys() } else if (typeof libs === 'function') {
      libs().then(() => { if (mpOpen) renderKeys() }).catch(() => { if (mpOpen) renderKeys() })
    }
  }

  function layoutGeo(first) {
    const geo = first ? readGeo() : null
    if (geo) {
      mpPinned = !!geo.pinned
      mpEl.style.width = Math.min(Math.max(560, geo.w || 680), innerWidth - 16) + 'px'
      mpEl.style.height = Math.min(Math.max(240, geo.h || 320), innerHeight - 16) + 'px'
      mpEl.style.left = (geo.x || 0) + 'px'
      mpEl.style.top = (geo.y || 0) + 'px'
      mpEl.style.right = 'auto'
      mpEl.style.bottom = 'auto'
      clampGeo()
    } else if (first) {
      const w = Math.min(720, innerWidth - 24)
      const h = Math.min(340, Math.max(300, innerHeight * .46))
      mpEl.style.width = w + 'px'
      mpEl.style.height = h + 'px'
      mpEl.style.left = Math.max(8, (innerWidth - w) / 2) + 'px'
      mpEl.style.top = Math.max(8, innerHeight - h - Math.max(24, innerHeight * .06)) + 'px'
    }
    syncPin()
  }

  function updateTargetLabel() {
    if (mpMode === 'insert') { mpTargetEl.textContent = '插入公式到草稿'; return }
    if (mpMode === 'edit') { mpTargetEl.textContent = '编辑草稿公式'; return }
    const q = mpTarget && mpTarget.q != null ? mpTarget.q : (activeBlank.i != null ? activeBlank.i : null)
    const slot = mpTarget && mpTarget.slot != null ? mpTarget.slot : (activeBlank.j != null ? activeBlank.j : null)
    mpTargetEl.textContent = q == null ? '数学公式输入' : '第 ' + (q + 1) + ' 题' + (slot == null ? '' : ' · 第 ' + (slot + 1) + ' 空')
  }

  function minimize() {
    if (mpMinimized) { restore(); return }
    mpMinimized = true
    mpEl.classList.add('min')
    mpBody.hidden = true
    mpEl.querySelector('.mathPadEditor').hidden = true
    mpEl.style.height = 'auto'
    const b = mpEl.querySelector('[data-mp="min"]')
    if (b) { b.textContent = '展开'; b.title = '展开面板' }
    saveGeo()
  }

  function restore() {
    mpMinimized = false
    mpEl.classList.remove('min')
    mpBody.hidden = false
    mpEl.querySelector('.mathPadEditor').hidden = false
    const b = mpEl.querySelector('[data-mp="min"]')
    if (b) { b.textContent = '收起'; b.title = '收起面板' }
    clampGeo()
  }

  function togglePin() {
    mpPinned = !mpPinned
    syncPin()
    saveGeo()
  }

  function syncPin() {
    if (!mpEl) return
    const b = mpEl.querySelector('[data-mp="pin"]')
    if (b) { b.setAttribute('aria-pressed', String(mpPinned)); b.classList.toggle('on', mpPinned) }
    mpEl.classList.toggle('pinned', mpPinned)
  }

  function setPane(pane) {
    mpPane = pane === 'digits' ? 'digits' : 'keys'
    mpEl.dataset.pane = mpPane
    mpEl.querySelectorAll('.mathPadPanes [data-pane]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pane === mpPane)))
  }

  function close(opts) {
    if (!mpEl || !mpOpen) return
    const silent = opts && opts.silent
    if (typeof atlasAct === 'function') atlasAct('数学键盘', mpOpenedAt ? Date.now() - mpOpenedAt : 0, mpOpenedIdx)
    mpOpenedAt = 0
    mpOpenedIdx = 0
    stashCurrent()
    if (!silent && value().trim()) warn('公式内容已保留，重新打开可继续编辑')
    mpOpen = false
    mpEl.hidden = true
    mpMinimized = false
    mpEl.classList.remove('min')
    if (mpGeoObserver) { mpGeoObserver.disconnect(); mpGeoObserver = null }
    if (mpMode === 'insert' && typeof scratchStopInsert === 'function') scratchStopInsert()
  }

  /* ---------- 确认与校验 ---------- */

  function validate(latex) {
    if (!latex) return '公式还是空的'
    if (/\\placeholder|#\?|#0/.test(latex)) return '还有空位没有填写'
    if (/\^\s*$|_\s*$/.test(latex)) return '指数或下标后面缺少内容'
    if (/\\frac\s*\{\s*\}\s*\{\s*\}/.test(latex)) return '分数缺少内容'
    let depth = 0
    for (const ch of latex) {
      if (ch === '{') depth++
      else if (ch === '}') { depth--; if (depth < 0) return '花括号不匹配' }
    }
    if (depth !== 0) return '花括号不匹配'
    let paren = 0
    for (const ch of latex) {
      if (ch === '(') paren++
      else if (ch === ')') { paren--; if (paren < 0) return '括号不匹配' }
    }
    if (paren !== 0) return '括号不匹配'
    return ''
  }

  function mpNote(msg) {
    if (mpNoteEl) mpNoteEl.textContent = msg || ''
  }

  function mpConfirm() {
    if (mpBusy) return
    const latex = value().trim()
    const problem = validate(latex)
    if (problem) { mpNote(problem); warn(problem); return }
    if (mpMode === 'insert') {
      if (!mpInsertPoint) { mpNote('先在草稿纸上点击一个位置'); return }
      if (typeof window.scratchInsertFormula !== 'function') { mpNote('草稿纸未打开'); return }
      const id = window.scratchInsertFormula(latex, mpInsertPoint)
      mpInsertPoint = null
      if (!id) { mpNote('插入失败，请重新定位'); return }
      mpStash = ''
      if (typeof toast === 'function') toast('公式已插入草稿')
      if (mpPinned) { mpNote('已插入，可继续编辑后再次插入'); return }
      close({silent: true})
      return
    }
    if (mpMode === 'edit') {
      if (typeof mpOnSave === 'function') mpOnSave(latex)
      if (mpPinned) { if (typeof toast === 'function') toast('公式已更新'); return }
      mpStash = ''
      if (typeof toast === 'function') toast('公式已更新')
      close({silent: true})
      return
    }
    const i = mpTarget && mpTarget.q != null ? mpTarget.q : activeBlank.i
    const j = mpTarget && mpTarget.slot != null ? mpTarget.slot : activeBlank.j
    if (i == null) { mpNote('请从某道填空题的空位打开数学键盘'); return }
    commitAnswer(i, j, latex)
  }

  /* ---------- 答案写入 ---------- */

  function questions() {
    return typeof P !== 'undefined' && P && Array.isArray(P.q) ? P.q : null
  }

  function commitAnswer(i, j, latex) {
    const qs = questions()
    if (!qs || !qs[i] || qs[i].t !== 'fill') { warn('当前题目不是填空题'); return }
    const q = qs[i]
    const slots = q.blanks || 1
    let slot = j
    if (slots === 1) slot = 0
    if (slot == null || slot < 0 || slot >= slots) {
      if (slots > 1) {
        pendingAnswer = {i, latex}
        modal('<h2>填入第几空</h2><p>这道题有 ' + slots + ' 个空位。</p><div class=row>' +
          Array.from({length: slots}, (_, k) => btn('第 ' + (k + 1) + ' 空', 'mpSlot:' + k)).join('') +
          btn('取消', 'close') + '</div>')
        return
      }
      slot = 0
    }
    const input = document.querySelector('#q' + i + ' [data-blank][data-slot="' + slot + '"]')
    if (!input) { warn('找不到对应的答案空位，请重试'); return }
    const existing = input.value.trim()
    if (existing && existing !== latex) {
      pendingAnswer = {i, j: slot, latex}
      modal('<h2>第 ' + (slot + 1) + ' 空已有答案</h2><p class=mono>' + esc(existing) + '</p>' +
        '<div class=row>' + btn('覆盖', 'mpWrite:0') + btn('插入到末尾', 'mpWrite:1') + btn('取消', 'close') + '</div>')
      return
    }
    writeAnswer(i, slot, latex)
  }

  function writeAnswer(i, slot, latex) {
    const input = document.querySelector('#q' + i + ' [data-blank][data-slot="' + slot + '"]')
    if (!input) { warn('找不到对应的答案空位，请重试'); return }
    input.value = latex
    input.dispatchEvent(new Event('input', {bubbles: true}))
    try { input.focus({preventScroll: true}) } catch {}
    warn('已填入第 ' + (slot + 1) + ' 空')
  }

  function handleAction(a) {
    if (!a) return
    if (a.indexOf('mpSlot:') === 0) {
      const slot = +a.slice(7)
      const p = pendingAnswer
      pendingAnswer = null
      if (p) { commitAnswer(p.i, slot, p.latex); const dlg = document.querySelector('dialog'); if (dlg && dlg.open) dlg.close() }
      return
    }
    if (a.indexOf('mpWrite:') === 0) {
      const mode = +a.slice(8)
      const p = pendingAnswer
      pendingAnswer = null
      const dlg = document.querySelector('dialog')
      if (dlg && dlg.open) dlg.close()
      if (!p) return
      const text = mode ? (document.querySelector('#q' + p.i + ' [data-blank][data-slot="' + p.j + '"]') || {}).value || '' : ''
      writeAnswer(p.i, p.j, mode ? (text ? text + p.latex : p.latex) : p.latex)
    }
  }

  // 场景 C：草稿公式填入答案
  function fillAnswer(latex) {
    if (typeof page === 'undefined' || page !== 8 || typeof D === 'undefined' || !D || D.pending) { warn('请在答题页使用'); return }
    const i = mpTarget && mpTarget.q != null ? mpTarget.q : (activeBlank.i != null ? activeBlank.i : D.index)
    const qs = questions()
    if (!qs || !qs[i] || qs[i].t !== 'fill') { warn('当前题目不是填空题'); return }
    const j = mpTarget && mpTarget.slot != null ? mpTarget.slot : (activeBlank.i === i ? activeBlank.j : null)
    commitAnswer(i, j, latex)
  }

  function setInsertPoint(point) {
    mpInsertPoint = point || null
    if (mpOpen) mpNote('已定位插入点，点击“插入草稿”')
  }

  function onQuestionChange(index) {
    if (!mpOpen || mpMode !== 'answer' || !mpTarget) return
    if (mpTarget.q === index) return
    stashCurrent()
    mpTarget = {q: index, slot: activeBlank.i === index ? activeBlank.j : null}
    mpStash = mpStashMap.get(stashKeyFor('answer', '', mpTarget)) || ''
    applyValue(mpStash)
    updateTargetLabel()
    mpNote('')
  }

  build()

  window.MathPad = {
    open: open,
    close: close,
    minimize: minimize,
    restore: restore,
    fillAnswer: fillAnswer,
    setInsertPoint: setInsertPoint,
    onQuestionChange: onQuestionChange,
    flush: function () { if (mpOpen) close({ silent: true }) },
    isOpen: function () { return mpOpen },
    isReady: function () { return !!(mpField && mpReady) },
    value: value
  }
})()


