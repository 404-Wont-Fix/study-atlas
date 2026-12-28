from playwright.sync_api import sync_playwright
import subprocess, os

PORT = 8763
env = dict(os.environ, FIXTURE_PORT=str(PORT))
server = subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE, env=env)
assert server.stdout.readline()
try:
    with sync_playwright() as p:
        os.makedirs('verification/smoke', exist_ok=True)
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
        lab('menu')
        page.locator('.atlasPractice').screenshot(path='verification/smoke/practice-menu.png')
        for mode in ['choice','chunk','parts','letters','sentence','pairs']:
            lab('play:'+mode)
            loc('[data-lab=skip]').wait_for()
            if mode=='choice':
                text=loc('.atlasPractice h3').inner_text()
                lab('close')
                page.reload()
                loc('.depot5').wait_for()
                lab('menu');lab('resume')
                assert text==loc('.atlasPractice h3').inner_text()
            while loc('[data-lab=skip]').count():
                q=page.evaluate("()=>{const r=JSON.parse(localStorage.getItem(prefix+'practice-v1'));return r.queue[r.index]}")
                if mode=='pairs':
                    for w,m in q['target']:
                        lab('left:'+str(q['left'].index(w)));lab('tile:'+str(q['tiles'].index(m)))
                else:
                    used=set()
                    for x in q['target']:
                        i=next(i for i,t in enumerate(q['tiles']) if t==x and i not in used)
                        lab('tile:'+str(i));used.add(i)
                    if mode=='letters': page.keyboard.press('Enter')
                    elif len(used)>1:lab('check')
                loc('.atlasPractice .right').wait_for()
                loc('[data-lab=next]').wait_for()
                page.wait_for_function("()=>document.querySelector('[data-lab=next]').textContent!=='保存并继续'")
                lab('next')
            lab('menu')
        lab('report')
        loc('.metrics').wait_for()
        page.set_viewport_size({'width':1320,'height':1750})
        loc('.atlasPractice').screenshot(path='verification/smoke/practice-report.png')
        assert loc('.metrics strong').count()==14
        page.set_viewport_size({'width':390,'height':844})
        assert page.evaluate("document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1")
        page.set_viewport_size({'width':1320,'height':800})
        lab('close')
        page.evaluate("go(7)")
        lab('ai')
        loc('[data-lab=add]').wait_for()
        lab('close')
        with page.expect_download(timeout=30000) as d:
            page.evaluate("backup()")
        import tempfile
        with tempfile.TemporaryDirectory() as tmp:
            d.value.save_as(tmp+'/backup.json')
            subprocess.run(['node','scripts/restore.mjs',tmp+'/backup.json',tmp+'/new.db'],check=True)
            import sqlite3,json
            db=sqlite3.connect(tmp+'/new.db')
            with open(tmp+'/backup.json', encoding='utf-8') as f: payload=json.load(f)
            assert db.execute('SELECT sum(ok) FROM game_attempts').fetchone()[0]==len(payload['data']['game_attempts'])
            for t in ['word_ability','word_meta','word_events','game_attempts','event_evidence','learning_sessions']:
                db.row_factory=sqlite3.Row
                assert [dict(x) for x in db.execute('SELECT * FROM '+t+' ORDER BY rowid')]==payload['data'][t],t
            db.close()
        assert not errors, errors
        print('Practice, resume, analytics, settings and backup OK')
finally:
    server.terminate()
