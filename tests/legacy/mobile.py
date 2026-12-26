from playwright.sync_api import sync_playwright
import subprocess, pathlib, os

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
        t = b.new_page(viewport={'width': 390, 'height': 844})
        t.set_default_timeout(8000)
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

        def settle():
            t.wait_for_function("()=>!document.querySelector('#view .inline-wait')", timeout=15000)
            t.wait_for_timeout(350)

        def snap(name):
            settle()
            width = t.evaluate("()=>[document.documentElement.scrollWidth,innerWidth]")
            print(name, width, flush=True)
            t.screenshot(path=str(shots / ('mobile-' + name + '.png')))
            assert width[0] <= width[1] + 1, width

        l('#pass').fill('sy1_' + '0' * 64)
        l('#connect button').click()
        l('.daySheet').wait_for()
        assert l('.mobileTabs').is_visible()
        assert l('.mobileTabs button').count() == 5
        assert not l('.indexRail').is_visible()
        snap('home')
        assert l('.inline-wait').count() == 0

        click('nav:1')
        snap('papers')
        click('start:WORDS')
        l('#q0').wait_for()
        snap('exam')
        t.evaluate("()=>{P.title='英语 Day 006 · 否定句专项与前七课综合阅读';redrawExam()}")
        t.wait_for_timeout(300)
        snap('exam-long')
        vw = t.evaluate("()=>innerWidth")
        icon_box = l('.mExamIcons .mIcon').last.bounding_box()
        assert icon_box['x'] + icon_box['width'] <= vw + 1, (icon_box, vw)
        assert l('.mExamPager .mPageNext').is_visible()
        assert t.evaluate("()=>{const e=document.querySelector('.mExamTop');return e.scrollWidth<=e.clientWidth+1}")
        dark = t.evaluate("()=>document.documentElement.classList.contains('dark')")
        click('theme')
        assert t.evaluate("()=>document.documentElement.classList.contains('dark')") != dark
        click('theme')
        assert t.evaluate("()=>document.documentElement.classList.contains('dark')") == dark
        click('mode')
        assert t.evaluate("()=>D.mode") == 'all'
        click('mode')
        assert t.evaluate("()=>D.mode") == 'one'
        assert l('.mExamPager').is_visible()

        click('answerSheet')
        t.wait_for_timeout(300)
        assert t.evaluate("()=>document.querySelector('.exam').classList.contains('sheetOn')")
        assert not l('.mobileTabs').is_visible()
        t.screenshot(path=str(shots / 'mobile-exam-sheet.png'))
        click('answerClose')
        t.wait_for_timeout(250)
        assert not t.evaluate("()=>document.querySelector('.exam').classList.contains('sheetOn')")
        assert l('.mobileTabs').is_visible()

        click('nav:0')
        snap('home2')
        click('nav:10')
        snap('words')
        click('nav:5')
        snap('stats')

        click('more')
        l('dialog[open]').wait_for()
        t.screenshot(path=str(shots / 'mobile-more.png'))
        click('close')

        for a, name in [
            ('nav:12', 'calendar'),
            ('nav:2', 'history'),
            ('nav:3', 'errors'),
            ('nav:4', 'knowledge'),
            ('nav:11', 'tools'),
            ('nav:6', 'subjects'),
            ('nav:7', 'settings'),
        ]:
            click('more')
            l('dialog[open]').wait_for()
            l('dialog[open] [data-a="' + a + '"]').click()
            snap(name)

        click('nav:10')
        snap('words2')
        click('wcStart')
        l('.work4').wait_for()
        t.wait_for_timeout(600)
        snap('practice')
        assert not l('.mobileTabs').is_visible()
        action_box = l('.actions4, .handInfo5').first.bounding_box()
        assert action_box and action_box['y'] + action_box['height'] <= t.evaluate("()=>innerHeight") + 1, action_box
        assert t.evaluate("()=>{const w=document.querySelector('.work4');return w.scrollHeight<=w.clientHeight+1}")

        assert not errors, errors
        print('Mobile passed')
finally:
    s.terminate()
