import os, subprocess
from playwright.sync_api import sync_playwright

PORT = 8807
env = dict(os.environ, FIXTURE_PORT=str(PORT))
server = subprocess.Popen(['node', 'tests/fixture.mjs'], stdout=subprocess.PIPE, env=env)
assert server.stdout.readline()
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ['CHROMIUM'], args=['--no-sandbox', '--disable-gpu'])
        pg = b.new_page(viewport={'width': 390, 'height': 844})
        pg.set_default_timeout(8000)

        def route(r):
            u = r.request.url
            if u.startswith('https://study.test/'):
                r.fulfill(path='dist/' + (u.split('study.test/')[1].split('?')[0] or 'index.html'))
            elif '/api/' in u:
                r.fulfill(response=r.fetch(url='http://127.0.0.1:%d/api/' % PORT + u.split('/api/')[1]))
            else:
                r.abort()

        pg.route('**/*', route)
        pg.goto('https://study.test/')
        pg.locator('#pass').fill('sy1_' + '0' * 64)
        pg.locator('#connect button').click()
        pg.locator('.desk10').wait_for()
        pg.evaluate("""async () => {
          await api('words', {words:[{word:'busy',meaning:'忙碌的'},{word:'early',meaning:'早的'},{word:'sleep',meaning:'睡觉'},{word:'homework',meaning:'家庭作业'},{word:'because',meaning:'因为'},{word:'friend',meaning:'朋友'},{word:'future',meaning:'未来'},{word:'finish',meaning:'完成'},{word:'free',meaning:'空闲的'},{word:'late',meaning:'迟的'}]})
          const rows=(await api('words')).rows
          for(const w of rows) await api('word',{action:'edit',...w,example:'I like '+w.word+'.'})
          await go(10)
        }""")
        pg.locator('.depot5').wait_for()
        pg.locator('[data-a="wcStart"]').first.click()
        pg.locator('.session10 .dealRoom').wait_for()
        pg.wait_for_timeout(900)
        print('overflow', pg.evaluate("()=>{const v=document.querySelector('#view');return [v.scrollWidth,v.clientWidth]}"))
        pg.screenshot(path='verification/repro/fix-deck-390.png')
        pg.locator('[data-a^="fxHand:1"]').click()
        pg.wait_for_timeout(900)
        pg.screenshot(path='verification/repro/fix-deck-390-b2.png')
        b.close()
finally:
    server.terminate()
