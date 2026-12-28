from playwright.sync_api import sync_playwright
import subprocess, os

server = subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE)
assert server.stdout.readline()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=os.environ.get('CHROMIUM'),
            args=['--no-sandbox', '--disable-gpu', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
        )
        page = browser.new_page(viewport={'width': 1320, 'height': 780})
        page.set_default_timeout(6000)
        page.on('pageerror', lambda err: print(err.stack, flush=True))

        def route(r):
            u = r.request.url
            if u.startswith('https://study.test/'):
                r.fulfill(path='dist/' + (u.split('study.test/')[1].split('?')[0] or 'index.html'))
            elif '/api/' in u:
                resp = r.fetch(url='http://127.0.0.1:8731/api/' + u.split('/api/')[1])
                r.fulfill(response=resp)
            else:
                r.abort()

        page.route('**/*', route)
        page.goto('https://study.test/')
        loc = page.locator

        def click(a):
            loc('[data-a="' + a + '"]').first.click()

        loc('#pass').fill('sy1_' + '0' * 64)
        loc('#connect button').click()
        click('nav:10')
        loc('.depot5').wait_for()
        page.evaluate("""async () => {
            await api('words', {words: [
                {word: 'phase', meaning: '阶段'},
                {word: 'reason', meaning: '理由'}
            ]});
            await go(10);
        }""")
        click('wcStart')
        loc('.dealCard').first.wait_for()
        count = loc('.dealCard').count()
        assert count >= 1, count
        for i in range(count):
            click('fxFlip:' + str(i))
        click('fxCollect')
        loc('.handCard').first.wait_for()
        assert page.evaluate('readRound().queue[0].study') is True
        click('fxSkip')
        result = page.evaluate("""() => {
            const r = readRound(), e = r.history.at(-1);
            return {reason: e.reason, solo: e.solo, kind: e.kind};
        }""")
        assert result['reason'] == 'skipped', result
        assert result['solo'] is False, result
        assert result['kind'] == '词义认读', result
        print('Phase 1 UI reason check passed')
        browser.close()
finally:
    server.terminate()
