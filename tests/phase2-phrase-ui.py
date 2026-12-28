from playwright.sync_api import sync_playwright
import subprocess, os

PORT = 8736
server = subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE, env=dict(os.environ, FIXTURE_PORT=str(PORT)))
assert server.stdout.readline()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--no-sandbox', '--disable-gpu'])
        page = browser.new_page(viewport={'width': 1320, 'height': 800})
        page.set_default_timeout(7000)
        page.on('pageerror', lambda err: print(err.stack, flush=True))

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
        loc('#pass').fill('sy1_' + '0' * 64)
        loc('#connect button').click()
        loc('[data-a="nav:10"]').first.wait_for()
        loc('[data-a="nav:10"]').first.click()
        loc('.depot5').wait_for()
        page.evaluate("""async () => {
            await api('phrases', {text: 'focus on', meaning: '专注于', kind: 'collocation', example: 'Focus on your study.'});
            await go(10);
        }""")
        loc('.depot5').wait_for()
        loc('[data-a="fxLibrary"]').first.click()
        loc('.wordControls').wait_for()
        loc('[data-a="libPhrases"]').first.click()
        page.wait_for_timeout(800)
        loc('dialog h2').filter(has_text='短语与固定搭配').wait_for()
        loc('[data-a="libPhrase:0"]').first.click()
        loc('.work4').wait_for()
        state = page.evaluate("""() => {const r=readRound();return {entry:r.entryType,kind:r.queue[0].kind,word:r.words[0].word}}""")
        assert state['entry'] == 'phrase', state
        assert state['word'] == 'focus on', state
        if state['kind'] in ('词义认读', '英选中', '中选英'):
            target = page.evaluate("""() => {const r=readRound(),q=r.queue[0],w=r.words[q.i];return q.opts.findIndex(t=>t.id===w.id)}""")
            loc('[data-a="fxPick:%d"]' % target).first.click()
        else:
            raise AssertionError('unexpected phrase prompt ' + str(state))
        click_next = loc('[data-a="fxNext"]').first
        click_next.click()
        loc('.finale5').wait_for()
        print('Phase 2 phrase UI check passed')
        browser.close()
finally:
    server.terminate()