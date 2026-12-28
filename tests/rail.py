from playwright.sync_api import sync_playwright
import subprocess, os

PORT = 8919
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
        def state():
            return page.evaluate("()=>{const r=JSON.parse(localStorage.getItem(prefix+'practice-v1'));return r.queue[r.index]}")
        def shot(name):
            if os.environ.get('RAIL_SHOTS'):
                page.screenshot(path=os.environ['RAIL_SHOTS']+'/'+name+'.png')
        def view(w,h):
            page.set_viewport_size({'width':w,'height':h})
            page.wait_for_timeout(150)
            assert page.evaluate("()=>{const d=document.querySelector('dialog');return !d.open||d.scrollWidth<=innerWidth+1}"),(w,h)
        def order(q):
            used=[]
            for t in q['target']:
                used.append(next(i for i,v in enumerate(q['tiles']) if v==t and i not in used))
            return used
        shot('home')
        lab('railDirect')
        loc('.nlTrain').wait_for()
        assert '计辅助' in loc('[data-lab=broadcast]').inner_text()
        assert '计辅助' in loc('[data-lab=half]').inner_text()
        assert '不计独立' in loc('.nlAssist').inner_text()
        assert loc('.nlHandle').is_disabled()
        for w,h in [(320,568),(360,740),(390,844),(820,1180),(1320,800)]:
            view(w,h)
            shot('start'+str(w))
        lever=loc('.nlHandle').bounding_box()
        assert lever and lever['y']+lever['height']<=800.5,lever
        ids=order(state())
        loc('[data-wagon="'+str(ids[1])+'"]').drag_to(loc('.nlInsert'))
        assert state()['used']==[ids[1]],state()
        lab('tile:'+str(ids[0]))
        page.wait_for_timeout(450)
        loc('[data-lab="remove:1"]').drag_to(loc('[data-lab="remove:0"]'),target_position={'x':3,'y':24})
        assert state()['used']==ids[:2],state()
        lab('close')
        lab('railDirect')
        loc('.nlTrain').wait_for()
        assert state()['used']==ids[:2]
        for i in ids[2:]:lab('tile:'+str(i))
        page.wait_for_timeout(350)
        for w,h in [(320,568),(390,844),(1320,800)]:
            view(w,h)
            shot('ready'+str(w))
        grip=loc('.nlHandle').bounding_box()
        page.mouse.move(grip['x']+28,grip['y']+9)
        page.mouse.down()
        page.mouse.move(grip['x']+28,grip['y']+41,steps=6)
        page.mouse.up()
        loc('.nlWon .right').wait_for()
        page.wait_for_function("()=>document.querySelector('[data-lab=next]').textContent!=='保存并继续'")
        assert state()['result']['ok'] and not state()['result']['assisted']
        page.wait_for_timeout(800)
        shot('departure')
        lab('next')
        loc('.nlTrain').wait_for()
        ids=order(state())
        for i in ids[::-1]:lab('tile:'+str(i))
        lab('check')
        loc('.nlLost .wrong').wait_for()
        page.wait_for_function("()=>document.querySelector('[data-lab=next]').textContent!=='保存并继续'")
        shot('fault')
        lab('railRepair')
        assert state()['used']==ids[::-1]
        for _ in ids:lab('undo')
        for i in ids:lab('tile:'+str(i))
        lab('check')
        loc('.nlWon').wait_for()
        assert state()['result']['assisted']
        page.wait_for_function("()=>document.querySelector('[data-lab=next]').textContent!=='保存并继续'")
        lab('close')
        page.evaluate("""()=>{const r=JSON.parse(localStorage.getItem(prefix+'practice-v1'));r.mode='pairs';localStorage.setItem(prefix+'practice-v1',JSON.stringify(r))}""")
        old=state()
        lab('railDirect')
        loc('.nlTrain').wait_for()
        lab('tile:0')
        lab('close')
        assert old==state()
        lab('railDirect')
        loc('.nlTrain [data-wagon="0"]').wait_for()
        assert not errors,errors
        print('Night Line viewport, shunting, resume, lever, correction, independent credit and saved round isolation passed')
finally:
    server.terminate()
