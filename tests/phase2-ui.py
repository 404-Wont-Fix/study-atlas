from playwright.sync_api import sync_playwright
import subprocess, os

PORT = 8735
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
            await api('words', {words: [
                {word: 'phase', meaning: '阶段', example: 'This phase is short.'},
                {word: 'bravo', meaning: '喝彩', example: 'The bravo was loud.'}
            ]});
            await go(10);
        }""")
        click('wcStart')
        loc('.dealCard').first.wait_for()
        for i in range(loc('.dealCard').count()):
            click('fxFlip:' + str(i))
        click('fxCollect')
        loc('.handCard').first.wait_for()

        def answer_one():
            state = page.evaluate("""() => {
                const r = readRound(), q = r.queue[0], w = r.words[q.i];
                return {kind: q.kind, opts: q.opts ? q.opts.map(x => x.id) : null, mask: q.mask || null, word: w.word}
            }""")
            if state['opts']:
                ids = state['opts']
                # The option id is the target word id; resolve it through the local row.
                target = page.evaluate("""() => { const r=readRound(), q=r.queue[0], w=r.words[q.i]; return q.opts.findIndex(t=>t.id===w.id) }""")
                click('fxPick:' + str(target))
            elif state['mask']:
                page.evaluate("""() => {
                    const r = readRound(), q = r.queue[0], w = r.words[q.i];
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
                    el.dispatchEvent(new Event('input',{bubbles:true}));
                    q.heard=true;
                }""")
                click('fxCheck')
            else:
                raise AssertionError('unexpected prompt ' + str(state))
            click('fxNext')

        # First pass: deal + 英选中 + 拼写 for all fresh words. Nothing is independent in this pass.
        while page.evaluate("() => {const r=readRound(); return !!r && r.phase!=='receipt' && r.queue.length>0}"):
            answer_one()
        loc('.finale5').wait_for()
        first = page.evaluate("() => readRound().history.filter(e => e.kind !== '初识')")
        assert first, first
        assert all(not e.get('solo') for e in first), first
        assert page.evaluate("() => readRound().words.every(w => (w.mastery||0) <= 1)")

        # A new pass after the 90-second minimum gap must produce independent credit.
        page.wait_for_timeout(95000)
        click('fxPass')
        page.wait_for_function("() => {const r=readRound(); return !!r && r.phase!=='receipt' && r.queue.length>0}")
        while page.evaluate("() => {const r=readRound(); return !!r && r.phase!=='receipt' && r.queue.length>0}"):
            answer_one()
        loc('.finale5').wait_for()
        click('fxDone')
        page.wait_for_timeout(4000)
        rows = page.evaluate("""async () => (await api('folio?mode=studied&size=10')).rows""")
        level = max((r.get('mastery') or 0) for r in rows)
        assert level >= 2, rows
        print('Phase 2 browser natural progression passed (mastery L%d)' % level)
        browser.close()
finally:
    server.terminate()