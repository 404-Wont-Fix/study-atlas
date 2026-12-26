from playwright.sync_api import sync_playwright
import subprocess, os

s = subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE)
assert s.stdout.readline()
try:
    with sync_playwright() as p:
        b = p.chromium.launch(
            executable_path=os.environ.get('CHROMIUM'),
            args=['--no-sandbox', '--disable-gpu'],
        )
        t = b.new_page(viewport={'width': 390, 'height': 600})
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

        def view_top():
            return t.evaluate("()=>document.querySelector('#view').scrollTop")

        def put(el, y):
            t.evaluate(
                """arg=>{const v=document.querySelector('#view'),e=document.querySelector(arg.el);v.scrollTop+=e.getBoundingClientRect().top-v.getBoundingClientRect().top-arg.y}""",
                {'el': el, 'y': y},
            )

        l('#pass').fill('sy1_' + '0' * 64)
        l('#connect button').click()
        l('.daySheet').wait_for()
        click('nav:1')
        click('start:WORDS')
        l('#q0').wait_for()
        assert l('.inline-wait').count() == 0
        click('mode')
        l('#q1').wait_for()

        put('#q1 .choice6 label', 90)
        t.wait_for_timeout(300)
        label = l('#q1 .choice6 label').first
        before_y = view_top()
        before_box = label.bounding_box()
        label.click()
        t.wait_for_timeout(700)
        after_y = view_top()
        after_box = label.bounding_box()
        print('option', before_y, after_y, before_box['y'], after_box['y'], flush=True)
        assert abs(after_y - before_y) <= 4, (before_y, after_y)
        assert abs(after_box['y'] - before_box['y']) <= 4, (before_box, after_box)

        put('#q1 [data-a^="unknown:"]', 120)
        t.wait_for_timeout(300)
        foot = l('#q1 [data-a^="unknown:"]').first
        before_y = view_top()
        before_box = foot.bounding_box()
        foot.click()
        t.wait_for_timeout(700)
        after_y = view_top()
        after_box = foot.bounding_box()
        print('footer', before_y, after_y, before_box['y'], after_box['y'], flush=True)
        assert abs(after_y - before_y) <= 4, (before_y, after_y)
        assert abs(after_box['y'] - before_box['y']) <= 4, (before_box, after_box)

        assert not errors, errors
        print('Scroll passed')
finally:
    s.terminate()
