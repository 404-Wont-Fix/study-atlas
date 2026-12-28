from playwright.sync_api import sync_playwright
import subprocess, os

PORT = 8793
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
        for k in ['radio','court','town','letter','dive','speed','story','sentence']:
            loc('.depot5 [data-lab=menu]').click()
            lab('play:'+k)
            loc('[data-lab=skip]').wait_for()
            assert page.evaluate("()=>document.querySelector('dialog').scrollWidth<=innerWidth+1")
            if k=='sentence':
                lab('hint')
                tip=loc('#hintText').inner_text()
                lab('hint')
                assert tip!=loc('#hintText').inner_text()
            while loc('[data-lab=skip]').count():
                q=page.evaluate("()=>{let r=JSON.parse(localStorage.getItem(prefix+'practice-v1'));return r.queue[r.index]}")
                indices=set()
                for t in q['target']:
                    i=next(i for i,x in enumerate(q['tiles']) if t==x and i not in indices)
                    indices.add(i)
                    lab('tile:'+str(i))
                if len(q['target'])>1:lab('check')
                loc('.right').last.wait_for()
                page.wait_for_function("()=>document.querySelector('[data-lab=next]').textContent!=='保存并继续'")
                lab('next')
            lab('close')
        page.evaluate("""async()=>{
          await api('attempt',{schema:'1.0',p:'WORDS',v:1,id:crypto.randomUUID(),seconds:30,answers:[
            {id:'q1',x:['word','desk'],flag:false,c:'unmarked'},
            {id:'q2',x:['A'],flag:false,c:'guessed'}]})
          sub='en';await go(5)
        }""")
        click('ixChapter:1')
        lab('exam:28')
        lab('topic7:0')
        loc('#repairForm').wait_for()
        lab('judge:skip')
        lab('repairNext')
        lab('judge:skip')
        lab('repairNext')
        lab('exam')
        loc('[data-lab="topic7:0"]').first.wait_for()
        assert page.evaluate("async()=>(await api('exam-map?days=28')).repairs.n")==2
        lab('close')
        click('ixChapter:2')
        lab('report:28')
        loc('.metrics').wait_for()
        lab('garden')
        lab('plant7:0')
        lab('plantPlay')
        loc('.mapBook').wait_for()
        lab('close')
        page.evaluate('go(7)')
        lab('prefs7')
        lab('preset7:2')
        assert loc('[name=dailyNew]').input_value()=='0'
        lab('save7')
        loc('dialog').wait_for(state='hidden')
        lab('ledger7')
        loc('dialog .reviewLine,dialog [data-lab=ai]').first.wait_for()
        assert not errors,errors
        print('Worlds, progressive hints, study settings, garden and exam drill integration passed')
finally:
    server.terminate()
