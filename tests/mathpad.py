from playwright.sync_api import sync_playwright
import subprocess, pathlib, os, sys

s = subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE)
assert s.stdout.readline()
shots = pathlib.Path(os.environ.get('SHOTS', '../shots8'))
shots.mkdir(exist_ok=True)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(
            executable_path=os.environ.get('CHROMIUM'),
            args=['--no-sandbox', '--disable-gpu'],
        )
        t = b.new_page(viewport={'width': 1320, 'height': 780}, accept_downloads=True)
        t.set_default_timeout(12000)
        errors = []
        t.on('pageerror', lambda err: (errors.append(str(err)), print(err.stack, flush=True)))
        t.on('console', lambda m: print('console', m.type, m.text, flush=True) if m.type == 'error' else None)

        def route(r):
            u = r.request.url
            if u.startswith('https://study.test/'):
                path = 'dist/' + (u.split('study.test/')[1].split('?')[0] or 'index.html')
                if path.endswith('.mjs'):
                    r.fulfill(path=path, content_type='text/javascript')
                else:
                    r.fulfill(path=path)
            elif '/api/' in u:
                resp = r.fetch(url='http://127.0.0.1:8731/api/' + u.split('/api/')[1])
                r.fulfill(response=resp)
            else:
                r.continue_()

        t.route('**/*', route)
        t.goto('https://study.test/')
        l = t.locator

        def click(a):
            loc = l('[data-a="' + a + '"]')
            for i in range(loc.count()):
                if loc.nth(i).is_visible():
                    loc.nth(i).click()
                    return
            loc.first.click()

        l('#pass').fill('sy1_' + '0' * 64)
        l('#connect button').click()
        l('.daySheet').wait_for()
        click('nav:1')
        click('start:WORDS')
        l('#q0').wait_for()

        assert l('#q0 .fillSet input[data-blank]').count() == 2
        assert l('#q0 .blankMath').count() == 2

        # 场景 A：从第一个空位打开数学键盘
        l('#q0 .blankMath').first.click()
        l('.mathPad').wait_for()
        assert l('.mathPad').is_visible()
        assert t.evaluate("()=>document.querySelector('.mathPadTarget').textContent.includes('第 1 空')")
        t.wait_for_function("()=>document.querySelector('math-field.mathPadField')&&customElements.get('math-field')&&MathPad.isReady()", timeout=30000)
        t.wait_for_timeout(300)
        assert t.evaluate("()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1")

        def key(n):
            l('.mathPadKeys .mathPadKey').nth(n).click()
            t.wait_for_timeout(120)

        def num(n):
            l('.mathPadRight [data-num="' + str(n) + '"]').click()
            t.wait_for_timeout(120)

        def move(n):
            l('.mathPadMove [data-move="' + str(n) + '"]').click()
            t.wait_for_timeout(100)

        # 分数：录入 2/3，再退出结构
        key(10)
        num(13)   # 2
        move(3)   # 下一占位符
        num(14)   # 3
        move(4)   # 退出结构
        latex = t.evaluate("()=>MathPad.value()")
        assert '\\frac' in latex, latex
        t.evaluate("MathPad.onQuestionChange(1)")
        assert not t.evaluate("MathPad.value()").strip()
        t.evaluate("MathPad.open({q:0,slot:0})")
        assert t.evaluate("MathPad.value()")==latex
        # 切换空位不丢未确认内容
        l('#q0 .blankMath').nth(1).click()
        t.wait_for_timeout(300)
        assert t.evaluate("()=>MathPad.value()").strip() == ''
        l('#q0 .blankMath').first.click()
        t.wait_for_timeout(300)
        assert '\\frac' in t.evaluate("()=>MathPad.value()")
        t.screenshot(path=str(shots / 'mathpad-desktop.png'))

        # 确认填入第 1 空
        l('.mathPadConfirm').click()
        t.wait_for_timeout(350)
        first = t.evaluate("()=>document.querySelector('#q0 [data-blank][data-slot=\"0\"]').value")
        second = t.evaluate("()=>document.querySelector('#q0 [data-blank][data-slot=\"1\"]').value")
        assert first.strip(), first
        assert second.strip() == '', second
        assert t.evaluate("()=>D.answers[0].x[0].length") > 0

        # 第二个空位不串位
        l('#q0 .blankMath').nth(1).click()
        t.wait_for_timeout(250)
        num(13)   # 2
        l('.mathPadConfirm').click()
        t.wait_for_timeout(300)
        assert t.evaluate("()=>document.querySelector('#q0 [data-blank][data-slot=\"0\"]').value") == first
        assert t.evaluate("()=>document.querySelector('#q0 [data-blank][data-slot=\"1\"]').value").strip() == '2'

        # 关闭面板
        l('.mathPad [data-mp=close]').click()
        t.wait_for_timeout(200)
        assert not l('.mathPad').is_visible()

        # 场景 B：草稿纸插入公式对象
        click('scratch')
        l('.scratchPad').wait_for()
        l('.scratchBar [data-s="formula"]').click()
        l('.mathPad').wait_for()
        assert t.evaluate("()=>document.querySelector('.mathPad').dataset.mode") == 'insert'
        box = l('.scratchInk').bounding_box()
        px, py = box['x'] + 320, box['y'] + 150
        t.mouse.click(px, py)
        t.wait_for_timeout(200)
        t.wait_for_function("()=>document.querySelector('math-field.mathPadField')&&MathPad.isReady()", timeout=30000)
        t.wait_for_timeout(300)
        key(5)    # 平方
        num(12)   # 1
        l('.mathPadConfirm').click()
        t.wait_for_timeout(500)
        rec = t.evaluate("()=>{const r=sessionStorage.getItem('atlas.scratch.v2');return r?JSON.parse(r):null}")
        assert rec and rec['objects'] and rec['objects'][-1]['k'] == 'f', rec
        placed = rec['objects'][-1]
        assert placed['latex'].strip()
        assert t.evaluate("()=>document.querySelector('.scratchPad').dataset.sel") == '1'

        # 锁定后不可拖动
        l('.scratchSelBar [data-x="lock"]').click()
        t.wait_for_timeout(250)
        rec = t.evaluate("()=>{const r=sessionStorage.getItem('atlas.scratch.v2');return r?JSON.parse(r):null}")
        assert rec['objects'][-1]['lock'] == 1, rec['objects'][-1]
        t.mouse.move(px + 6, py + 6)
        t.mouse.down()
        t.mouse.move(px + 120, py + 40, steps=8)
        t.mouse.up()
        t.wait_for_timeout(250)
        rec = t.evaluate("()=>{const r=sessionStorage.getItem('atlas.scratch.v2');return r?JSON.parse(r):null}")
        assert abs(rec['objects'][-1]['tx']) <= 1, rec['objects'][-1]
        l('.scratchSelBar [data-x="lock"]').click()
        t.wait_for_timeout(200)

        # 存图包含公式
        with t.expect_download() as dl:
            l('.scratchBar [data-s="export"]').click()
        out = shots / dl.value.suggested_filename
        dl.value.save_as(out)
        assert out.stat().st_size > 1200, out.stat().st_size

        # 双击公式编辑
        t.mouse.dblclick(px + 8, py + 8)
        l('.mathPad').wait_for()
        t.wait_for_function("()=>MathPad.isReady()", timeout=30000)
        t.wait_for_timeout(300)
        assert t.evaluate("()=>document.querySelector('.mathPad').dataset.mode") == 'edit'
        l('.mathPadRight [data-num="0"]').click()
        t.wait_for_timeout(150)
        l('.mathPadKeys .mathPadKey').nth(0).click()   # x
        l('.mathPadConfirm').click()
        t.wait_for_timeout(500)
        rec = t.evaluate("()=>{const r=sessionStorage.getItem('atlas.scratch.v2');return r?JSON.parse(r):null}")
        assert rec['objects'][-1]['latex'].strip() != placed['latex'].strip()

        # 场景 C：草稿公式填入答案（当前激活空位为第 2 空，已有答案 → 覆盖）
        l('.scratchSelBar [data-x="fill"]').click()
        t.wait_for_timeout(300)
        if l('dialog[open]').count():
            l('[data-a="mpWrite:0"]').click()
            t.wait_for_timeout(400)
        filled = t.evaluate("()=>D.answers[0].x[1]")
        assert filled and filled.strip(), filled
        assert t.evaluate("()=>document.querySelector('#q0 [data-blank][data-slot=\"1\"]').value") == filled

        # 刷新后公式对象与答案恢复
        l('.scratchBar [data-s="close"]').click()
        t.wait_for_timeout(300)
        kept = t.evaluate("()=>{const r=sessionStorage.getItem('atlas.scratch.v2');return r?JSON.parse(r).objects.length:0}")
        t.reload()
        t.wait_for_function("()=>document.querySelector('#q0')||document.querySelector('.daySheet')", timeout=15000)
        if not l('#q0').count():
            click('nav:1')
            click('start:WORDS')
            l('#q0').wait_for()
        assert t.evaluate("()=>D.answers[0].x[1]") == filled
        click('scratch')
        l('.scratchPad').wait_for()
        assert t.evaluate("()=>{const r=sessionStorage.getItem('atlas.scratch.v2');return r?JSON.parse(r).objects.length:0}") == kept
        assert l('.scratchFormula').count() >= 1

        # 移动端抽屉
        l('.scratchBar [data-s="close"]').click()
        t.set_viewport_size({'width': 390, 'height': 844})
        t.wait_for_timeout(300)
        l('#q0 .blankMath').first.click()
        t.wait_for_timeout(400)
        mp = l('.mathPad').bounding_box()
        assert mp and mp['x'] >= -1 and mp['x'] + mp['width'] <= 391, mp
        t.screenshot(path=str(shots / 'mathpad-mobile.png'))
        t.set_viewport_size({'width': 1320, 'height': 780})

        assert not errors, errors
        print('MathPad passed')
finally:
    s.terminate()
