from playwright.sync_api import sync_playwright
import subprocess, os

PORT = 8923
env = dict(os.environ, FIXTURE_PORT=str(PORT))
server = subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE, env=env)
assert server.stdout.readline()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=os.environ.get('CHROMIUM'),
            args=['--no-sandbox', '--disable-gpu', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
        )
        page = browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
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
            loc('.mobileTabs [data-a="' + a + '"]').first.tap()

        loc('#pass').fill('sy1_' + '0' * 64)
        loc('#connect button').click()
        click('nav:10')
        loc('.depot5').wait_for()
        page.evaluate("""async()=>{
          let words=(await api('words')).rows;
          for(const w of words) await api('word',{action:'edit',...w,example:({teacher:'My teacher is very kind.',student:'I am a student at this school.',desk:'My book is on the desk.'})[w.word]})
          words=(await api('words')).rows
          await api('folio',{batch:crypto.randomUUID(),round:crypto.randomUUID(),events:words.map(w=>({actionId:crypto.randomUUID(),kind:'初识',id:w.id,input:'',rev:w.rev,base:w.tries,day:studyDay(),seconds:3}))})
          await go(10)
        }""")
        def lab(a):
            loc('[data-lab="'+a+'"]').last.click()
        def tap(key):
            loc('[data-lab="'+key+'"]').first.tap()
        def snapshot(name):
            if os.environ.get('RAIL_SHOTS'):
                page.screenshot(path=os.environ['RAIL_SHOTS']+'/'+name+'.png')
        page.evaluate("()=>{window.spoken=[];window.pronounce=(s)=>{spoken.push(s);return Promise.resolve(true)}}")
        tap('railDirect')
        loc('.nlTrain').wait_for()
        snapshot('mobile')
        tap('broadcast')
        for j in range(3):
            q=page.evaluate('()=>{const r=JSON.parse(localStorage.getItem(prefix+"practice-v1"));return r.queue[r.index]}')
            if j==0:
                assert q['help']
                assert page.evaluate("spoken[0]")==' '.join(q['target'])
            ids=[]
            for t in q['target']:
                i=next(i for i,x in enumerate(q['tiles']) if x==t and i not in ids)
                tap('tile:'+str(i))
                ids.append(i)
            assert loc('.nlHandle').is_enabled()
            page.wait_for_timeout(370)
            snapshot('line'+str(j))
            tap('check')
            loc('.nlWon .right').wait_for()
            page.wait_for_function("()=>document.querySelector('[data-lab=next]').textContent!=='保存并继续'")
            if j==1:
                page.wait_for_timeout(1000)
                snapshot('ride')
            tap('next')
        loc('.nlJournal').wait_for()
        assert loc('.nlReceipts article').count()==3
        snapshot('booklet')
        tap('railRead:1')
        assert len(page.evaluate('spoken'))==2
        tap('retry')
        loc('.nlTrain').wait_for()
        assert page.evaluate("JSON.parse(localStorage.getItem(prefix+'practice-v1')).queue.length")==1
        assert not errors,errors
        print('Touch boarding, voice request, 3 stations, journey receipts and assisted replay passed')
finally:
    server.terminate()
