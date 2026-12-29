from playwright.sync_api import sync_playwright
import subprocess, os

PORT = 8782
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
          for(const w of words) await api('word',{action:'edit',...w,example:'I like the '+w.word+'.'})
          words=(await api('words')).rows
          await api('folio',{batch:crypto.randomUUID(),round:crypto.randomUUID(),events:words.map(w=>({actionId:crypto.randomUUID(),kind:'初识',id:w.id,input:'',rev:w.rev,base:w.tries,day:studyDay(),seconds:3}))})
          await go(10)
        }""")
        def lab(a):
            loc('[data-lab="'+a+'"]').last.click()
        assert page.evaluate("""()=>valid8('M10 20L90 20L40 80Z')&&!valid8('<script>alert(1)</script>')""")
        page.evaluate("""()=>{window.spoken=[];window.pronounce=(s)=>{spoken.push(s);return Promise.resolve(true)}}""")
        for k in 'sentence town radio story speed parts choice letters chunk court pairs dive letter garden'.split():
            loc('.depot5 [data-lab=menu]').click()
            lab('garden' if k=='garden' else 'play:'+k)
            if k!='garden': loc('[data-lab=skip]').wait_for()
            for w,h in [(320,568),(360,740),(390,844),(1320,800)]:
                page.set_viewport_size({'width':w,'height':h})
                assert page.evaluate("""()=>{const d=document.querySelector('dialog');return d.scrollWidth<=innerWidth+1}"""),(k,w)
                if k=='parts':
                    assert loc('.pane12').evaluate("el=>getComputedStyle(el).display==='grid' && Array.from(el.children).every(x=>x.clientWidth<=54&&x.clientHeight<=54)"),(k,w)
                if os.environ.get('ATLAS_SHOTS') and w in [390,1320]:
                    page.wait_for_timeout(360)
                    page.screenshot(path=os.path.join(os.environ['ATLAS_SHOTS'],f'{k}-{w}.png'))
            if k=='sentence':
                lab('broadcast')
                assert page.evaluate("""()=>{const q=JSON.parse(localStorage.getItem(prefix+'practice-v1')).queue[0];return q.help&&spoken.at(-1)===q.target.join(' ')}""")
            elif k=='radio':
                assert page.evaluate('spoken.length')==2
                lab('skip')
                page.wait_for_function("()=>document.querySelector('[data-lab=next]').textContent!=='保存并继续'")
                lab('next')
                page.wait_for_function('()=>spoken.length===3')
            elif k=='speed':
                assert 0<int(loc('#seconds7').inner_text().split()[0])<=10
            elif k=='garden':
                assert loc('.trees7 i svg').count()>=3
            lab('close')
            page.evaluate("()=>localStorage.removeItem(prefix+'practice-v1')")
        assert not errors,errors
        print('Atelier scenes, viewport widths, speech triggers, icon validation and hint flags passed')
finally:
    server.terminate()
