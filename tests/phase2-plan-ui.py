from playwright.sync_api import sync_playwright
import subprocess, os

PORT = 8738
env = dict(os.environ, FIXTURE_PORT=str(PORT))
server = subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE, env=env)
assert server.stdout.readline()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=os.environ.get('CHROMIUM'),
            args=['--no-sandbox', '--disable-gpu', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
        )
        page = browser.new_page(viewport={'width': 1320, 'height': 800})
        page.set_default_timeout(7000)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))

        def route(r):
            u = r.request.url
            if u.startswith('https://study.test/'):
                r.fulfill(path='dist/' + (u.split('study.test/')[1].split('?')[0] or 'index.html'))
            elif '/api/' in u:
                resp = r.fetch(url='http://127.0.0.1:%d/api/' % PORT + u.split('/api/')[1])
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
                {word: 'planword', meaning: '计划词', example: 'A planword example.'},
                {word: 'routeword', meaning: '路线词', example: 'A routeword example.'}
            ]});
            await go(10);
        }""")
        plan = page.evaluate("""async () => (await api('study/plan'))""")
        assert plan['new']['scheduled'] >= 2, plan
        assert plan['new']['target'] == 10, plan
        assert plan['items'], plan
        click('nxPlan')
        loc('.dealCard').first.wait_for()
        assert not errors, errors
        print('Phase 2 daily-plan UI starts from scheduler items')
        browser.close()
finally:
    server.terminate()
