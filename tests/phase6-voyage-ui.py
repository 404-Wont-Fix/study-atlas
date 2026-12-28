from playwright.sync_api import sync_playwright
import subprocess, os

PORT = 8787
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
        page.set_viewport_size({'width':390,'height':844})
        lab('menu')
        for w,h in [(320,568),(360,740),(390,844),(430,932),(820,1180)]:
            page.set_viewport_size({'width':w,'height':h})
            assert page.evaluate("()=>{const d=document.querySelector('dialog');return d.scrollWidth<=d.clientWidth+1}")
            assert loc('[data-lab="play:auto"]').bounding_box()['y']+40<=h
        page.set_viewport_size({'width':390,'height':844})
        lab('play:letters')
        tile=loc('[data-lab="tile:0"]')
        tile.drag_to(loc('.slots'))
        loc('[data-lab="remove:0"]').wait_for()
        lab('remove:0')
        assert not loc('[data-lab="remove:0"]').count()
        lab('hint')
        page.route('**/api/game-attempt',lambda r:r.abort(),times=1)
        lab('skip')
        loc('#practiceNote:not(:empty)').wait_for()
        lab('next')
        loc('[data-lab=skip]').wait_for()
        while loc('[data-lab=skip]').count():
            lab('skip')
            page.wait_for_function("()=>document.querySelector('[data-lab=next]').textContent!=='保存并继续'")
            lab('next')
        lab('retry')
        assert page.evaluate("()=>JSON.parse(localStorage.getItem(prefix+'practice-v1')).queue.every(q=>!q.result&&!q.help&&!q.used.length)")
        lab('close')
        page.evaluate("go(7)")
        lab('ai')
        lab('budget')
        loc('#amountForm input').fill('6800')
        lab('saveAmount:budget')
        lab('add')
        loc('#addModel .inkSelect').click()
        page.get_by_role('option',name='JPY').click()
        assert loc('[name=currency]').input_value()=='JPY'
        assert loc('[name=cachedInputPricePerM]').count()
        lab('close')
        page.evaluate("""async()=>{
          await api('attempt',{schema:'1.0',p:'WORDS',v:1,id:crypto.randomUUID(),seconds:30,answers:[
            {id:'q1',x:['word','desk'],flag:false,c:'unmarked'},
            {id:'q2',x:['B'],flag:false,c:'unmarked'}]})
          sub='en';await go(3)
        }""")
        lab('drill')
        loc('#repairForm input').nth(0).fill('Pupil')
        loc('#repairForm input').nth(1).fill('teacher')
        lab('judge:solo')
        loc('.atlasPractice .right').wait_for()
        lab('repairNext')
        loc('#repairForm input[value=A]').check()
        lab('judge:guess')
        lab('repairNext')
        lab('repairAgain')
        assert loc('#repairForm input[value=A]').count()==1
        loc('#repairForm input[value=A]').check()
        lab('judge:solo')
        lab('repairNext')
        assert '1 / 1' in loc('.summary').inner_text()
        lab('close')
        assert page.evaluate("async()=>(await api('shelf?section=errors&s=en&offset=0')).rows.filter(x=>x.earned===0).length")==2
        assert not errors,errors
        print('Voyage portrait, drag, recovery, budget and blind retry passed')
finally:
    server.terminate()
