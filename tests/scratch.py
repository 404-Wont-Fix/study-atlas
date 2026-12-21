from playwright.sync_api import sync_playwright
import subprocess, pathlib, os, sys

s = subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE)
assert s.stdout.readline()
shots = pathlib.Path('../shots6')
shots.mkdir(exist_ok=True)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(
            executable_path=os.environ.get('CHROMIUM'),
            args=['--no-sandbox', '--disable-gpu'],
        )
        t = b.new_page(viewport={'width': 1320, 'height': 780}, accept_downloads=True)
        t.set_default_timeout(6000)
        errors = []
        t.on('pageerror', lambda err: (errors.append(str(err)), print(err.stack, flush=True)))

        def route(r):
            u = r.request.url
            if u.startswith('https://study.test/'):
                r.fulfill(path='web/' + (u.split('study.test/')[1].split('?')[0] or 'index.html'))
            elif '/api/' in u:
                resp = r.fetch(url='http://127.0.0.1:8731/api/' + u.split('/api/')[1])
                r.fulfill(response=resp)
            else:
                r.abort()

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

        def bar(s, v=None):
            sel = '.scratchBar [data-s="' + s + '"]'
            if v:
                sel += '[data-v="' + v + '"]'
            l(sel).first.click()

        def state():
            return t.evaluate("()=>document.querySelector('.scratchPad')?.dataset.skin")

        def record():
            return t.evaluate("()=>{const r=sessionStorage.getItem('atlas.scratch.v1');return r?JSON.parse(r):null}")

        def draw():
            box = l('.scratchInk').bounding_box()
            x = box['x'] + box['width'] / 2
            y = box['y'] + box['height'] / 2 + 70
            t.mouse.move(x - 90, y - 40)
            t.mouse.down()
            t.mouse.move(x + 80, y + 50, steps=10)
            t.mouse.up()
            t.wait_for_timeout(450)

        def drag_bar(x, y):
            g = l('.scratchGrip').first
            gb = g.bounding_box()
            t.mouse.move(gb['x'] + gb['width'] / 2, gb['y'] + gb['height'] / 2)
            t.mouse.down()
            t.mouse.move(x, y, steps=10)
            t.mouse.up()
            t.wait_for_timeout(250)

        l('#pass').fill('sy1_' + '0' * 64)
        l('#connect button').click()
        l('.daySheet').wait_for()
        click('nav:1')
        click('start:WORDS')
        l('#q0').wait_for()

        assert t.evaluate("()=>!!document.querySelector('.exam .side [data-a=scratch]')")
        open_box = l('.exam .side [data-a=scratch]').bounding_box()
        submit_box = l('.exam .side [data-a=submit]').bounding_box()
        assert open_box['y'] < submit_box['y'], (open_box, submit_box)
        side_box = l('.exam .side').bounding_box()
        q_box = l('.exam .stack .question').first.bounding_box()
        assert abs(side_box['y'] - q_box['y']) <= 2, (side_box['y'], q_box['y'])

        click('scratch')
        l('.scratchPad').wait_for()
        assert l('.scratchPad').is_visible()
        assert state() == 'clear'
        bar_box = l('.scratchBar').bounding_box()
        assert bar_box['y'] + bar_box['height'] > 780 - 80, bar_box
        drag_bar(420, 220)
        assert l('.scratchBar').bounding_box()['y'] < 320
        drag_bar(660, 730)
        assert l('.scratchBar').bounding_box()['y'] > 600
        draw()
        assert record() and len(record()['actions']) >= 1, record()
        t.screenshot(path=str(shots / 'scratch-clear.png'))

        bar('skin', 'glass')
        assert state() == 'glass'
        f = t.evaluate("()=>getComputedStyle(document.querySelector('.scratchPad')).backdropFilter")
        print('glass filter:', f, flush=True)
        assert 'blur' in f, f
        t.screenshot(path=str(shots / 'scratch-glass.png'))

        bar('skin', 'paper')
        assert state() == 'paper'
        before = t.evaluate("()=>document.querySelector('.scratchPad').dataset.paper")
        bar('paper')
        after = t.evaluate("()=>document.querySelector('.scratchPad').dataset.paper")
        assert before != after, (before, after)
        t.screenshot(path=str(shots / 'scratch-paper.png'))

        bar('skin', 'clear')
        bar('hand')
        assert t.evaluate("()=>document.querySelector('.scratchPad').dataset.hand") == 'true'
        assert t.evaluate("()=>getComputedStyle(document.querySelector('.scratchPad')).pointerEvents") == 'none'
        click('mode')
        l('#q1').wait_for()
        l('.choice6 label').first.click()
        t.wait_for_timeout(350)
        assert t.evaluate("()=>D.answers[1].x.length") >= 1
        bar('hand')
        draw()

        n = len(record()['actions'])
        bar('undo')
        assert len(record()['actions']) == n - 1
        bar('clear')
        assert record()['actions'][-1]['k'] == 'c'
        bar('undo')
        assert len(record()['actions']) >= 1

        with t.expect_download() as dl:
            bar('export')
        name = dl.value.suggested_filename
        out = shots / name
        dl.value.save_as(out)
        assert out.stat().st_size > 0
        print('download:', name, out.stat().st_size, flush=True)

        bar('skin', 'paper')
        with t.expect_download() as dl2:
            bar('export')
        dl2.value.save_as(shots / 'scratch-paper-export.png')
        bar('skin', 'clear')

        bar('close')
        assert not l('.scratchPad').is_visible()
        click('scratch')
        l('.scratchPad').wait_for()
        assert len(record()['actions']) >= 1

        t.set_viewport_size({'width': 390, 'height': 844})
        t.wait_for_timeout(300)
        box = l('.scratchBar').bounding_box()
        assert box['x'] >= 0 and box['x'] + box['width'] <= 390 + 1, box
        assert l('.scratchGrip').is_visible()
        assert l('.scratchClose').is_visible()
        draw()
        t.screenshot(path=str(shots / 'scratch-mobile.png'))
        t.set_viewport_size({'width': 1320, 'height': 780})
        t.wait_for_timeout(300)

        t.emulate_media(color_scheme='dark')
        t.wait_for_timeout(300)
        assert t.evaluate("()=>document.documentElement.classList.contains('dark')")
        t.screenshot(path=str(shots / 'scratch-dark.png'))
        t.emulate_media(color_scheme='light')
        t.wait_for_timeout(200)

        bar('skin', 'paper')
        bar('close')
        kept = len(record()['actions'])
        t.reload()
        t.wait_for_function("()=>document.querySelector('#q0')||document.querySelector('.daySheet')", timeout=9000)
        if not l('#q0').count():
            click('nav:1')
            click('start:WORDS')
        l('#q0').wait_for()
        click('scratch')
        l('.scratchPad').wait_for()
        assert len(record()['actions']) == kept, (kept, record())
        print('refresh restore:', kept, flush=True)

        bar('close')
        click('nav:1')
        t.wait_for_timeout(250)
        assert record() is None, record()
        click('start:WORDS')
        l('#q0').wait_for()
        click('scratch')
        l('.scratchPad').wait_for()
        assert len(record()['actions']) == 0, record()
        bar('close')
        click('submit')
        click('send')
        l('.scoreLayout').wait_for()
        assert record() is None, record()
        print('submit clear: ok', flush=True)

        assert not errors, errors
        print('Scratch passed')
finally:
    s.terminate()
