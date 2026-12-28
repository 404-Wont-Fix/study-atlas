from playwright.sync_api import sync_playwright
import json
import subprocess, os

PORT = 8737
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

        def click(a):
            loc('[data-a="' + a + '"]').first.click()

        loc('#pass').fill('sy1_' + '0' * 64)
        loc('#connect button').click()
        click('nav:10')
        loc('.depot5').wait_for()
        page.evaluate("""async () => {
            await api('words', {words: [{word: 'weakword', meaning: '薄弱的词', example: 'This weakword is short.'}]});
            await go(10);
        }""")
        click('wcStart')
        loc('.dealCard').first.wait_for()
        for i in range(loc('.dealCard').count()):
            click('fxFlip:' + str(i))
        click('fxCollect')
        loc('.handCard').first.wait_for()

        def answer_one(wrong=False):
            state = page.evaluate("""() => {
                const r = readRound(), q = r.queue[0], w = r.words[q.i];
                return {kind: q.kind, opts: q.opts ? q.opts.map(x => x.id) : null, mask: q.mask || null, word: w.word}
            }""")
            if state['opts']:
                target = page.evaluate("""() => { const r=readRound(), q=r.queue[0], w=r.words[q.i]; return q.opts.findIndex(t=>t.id===w.id) }""")
                pick = (target + 1) % len(state['opts']) if wrong else target
                click('fxPick:' + str(pick))
            elif state['mask']:
                page.evaluate("""() => {
                    const r=readRound(), q=r.queue[0], w=r.words[q.i];
                    for (const el of document.querySelectorAll('.gapLetter')) {
                        const pos = +el.dataset.pos;
                        el.value = w.word[pos];
                        el.dispatchEvent(new Event('input', {bubbles: true}));
                    }
                }""")
                click('fxCheck')
            elif state['kind'] in ('独立回忆', '听写'):
                page.evaluate("""() => {
                    const r=readRound(), q=r.queue[0], w=r.words[q.i];
                    const el=document.querySelector('#transcript');
                    el.value=w.word;
                    el.dispatchEvent(new Event('input', {bubbles:true}));
                    q.heard=true;
                }""")
                click('fxCheck')
            else:
                raise AssertionError('unexpected prompt ' + str(state))
            click('fxNext')

        # Make one real error, then finish the first pass.
        answer_one(wrong=True)
        while page.evaluate("() => {const r=readRound(); return !!r && r.phase!=='receipt' && r.queue.length>0}"):
            answer_one()
        loc('.finale5').wait_for()
        assert page.evaluate("() => readRound().history.some(e => e.kind !== '初识' && !e.ok)"), 'expected a weak event'
        assert page.evaluate("() => !!document.querySelector('[data-a=fxWeak]')"), 'weak button missing'
        weak_id = page.evaluate("() => {const r=readRound();const e=r.history.find(x=>x.kind!=='初识'&&!x.ok);return e?.id}")
        assert weak_id, 'weak event id missing'

        # The weak route must be eligible after real independent conditions.
        page.wait_for_timeout(100000)
        click('fxWeak')
        page.wait_for_function("() => {const r=readRound(); return !!r && r.phase!=='receipt' && r.queue.length>0}")
        while page.evaluate("() => {const r=readRound(); return !!r && r.phase!=='receipt' && r.queue.length>0}"):
            answer_one()
        loc('.finale5').wait_for()
        click('fxDone')
        page.wait_for_timeout(4000)
        rows = page.evaluate("""async () => (await api('folio?mode=studied&size=10')).rows""")
        row = next(w for w in rows if w['id'] == weak_id)
        solo = [v for v in (row.get('abilities') or {}).values() if (v.get('solo') or 0) > 0]
        assert solo, json.dumps(row)
        print('Phase 2 weak-entry independence passed (solo %d)' % len(solo))
        browser.close()
finally:
    server.terminate()
