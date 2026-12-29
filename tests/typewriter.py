from playwright.sync_api import sync_playwright
import subprocess, os

PORT = 8955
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
        page.evaluate("""async()=>{
          let words=(await api('words')).rows;
          for(const w of words) await api('word',{action:'edit',...w,example:'My friends come to my home every week with the '+w.word+'.'})
          words=(await api('words')).rows
          await api('folio',{batch:crypto.randomUUID(),round:crypto.randomUUID(),events:words.map(w=>({actionId:crypto.randomUUID(),kind:'初识',id:w.id,input:'',rev:w.rev,base:w.tries,day:studyDay(),seconds:3}))})
          await go(10)
        }""")
        def lab(a):
            loc('[data-lab="'+a+'"]').last.click()
        out = os.environ.get("TYPE_SHOTS")
        def shot(name):
            if out:
                page.wait_for_timeout(370)
                page.screenshot(path=out+'/'+name+'.png')
        def progress(key):
            return page.evaluate("k=>JSON.parse(localStorage.getItem(prefix+k))",key)
        shot('home82')
        lab('railDirect')
        loc('.nightLine').wait_for()
        lab('close')
        rail = progress('practice-v1')
        assert rail['mode']=='sentence'
        lab('typeDirect')
        loc('.twRack').wait_for()
        assert loc('.twWell .twReturn').is_hidden()
        assert loc('.twLever').is_visible()
        shot('typewriter-desktop')
        def question():
            return progress('type-room-v1')['queue'][0]
        # Select a fixture containing a repeated letter before testing resume.
        page.evaluate("""()=>{const k=prefix+'type-room-v1',r=JSON.parse(localStorage.getItem(k));const i=r.queue.findIndex(q=>new Set(q.word).size<q.word.length);if(i>0){[r.queue[0],r.queue[i]]=[r.queue[i],r.queue[0]];localStorage.setItem(k,JSON.stringify(r))}}""")
        lab('close')
        lab('typeDirect')
        loc('.twRack').wait_for()
        word=question()['word'].lower()
        assert len(set(word))<len(word),word
        def cap(c):
            loc('.twRoom [data-cap="'+c+'"]').click()
        cap(word[0])
        assert len(question()['used'])==1
        cap('back')
        assert not question()['used']
        page.keyboard.press(word[0])
        lab('close')
        lab('typeDirect')
        loc('.twSlots button').wait_for()
        assert loc('.twSlots button').inner_text().lower()==word[0]
        for width,height in [(320,640),(390,844),(768,1024),(1366,768)]:
            page.set_viewport_size({'width':width,'height':height})
            assert loc('dialog').evaluate('e=>e.scrollWidth<=e.clientWidth')
            if width<=760:
                assert loc('.twWell .twReturn').is_visible()
                assert loc('.twLever').is_hidden()
            else:
                assert loc('.twWell .twReturn').is_hidden()
                assert loc('.twLever').is_visible()
            if width==390:
                shot('typewriter-mobile')
        for c in word[1:]:
            cap(c)
        assert len(question()['used'])==len(word)
        assert len(set(question()['used']))==len(word)
        shot('twReady')
        page.keyboard.press('Enter')
        loc('.twFoot .right').wait_for()
        page.wait_for_function("()=>document.querySelector('[data-lab=next]').textContent!=='保存并继续'")
        shot('twCorrect')
        lab('next')
        loc('.twRack').wait_for()
        lab('skip')
        loc('.twFoot .wrong').wait_for()
        shot('twWrong')
        lab('close')
        assert progress('practice-v1')==rail
        lab('railDirect')
        loc('.nightLine').wait_for()
        assert progress('practice-v1')['session']==rail['session']
        assert not errors,errors
        print('Typewriter direct entry, physical keys, pointer keys, resume, grading and rail isolation passed')
finally:
    server.terminate()
